import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { CreateSupervisorsDto } from '../../../dto/login-user/CreateSupervisorsDto.dto';
import { UpdateSupervisorsDto } from '../../../dto/login-user/UpdateSupervisorsDto.dto';
import * as bcrypt from 'bcrypt';
import { User } from '../../user-login.service';
import { MailgunService } from 'src/mailgun/mailgun.service';

interface JwtUser {
  story_id: string;
  role: number;
}

@Injectable()
export class SupervisorsService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly dataSource: DataSource,

    private readonly mailgunService: MailgunService
  ) {}

  // -------------------------------------------------------------
  private checkCompanyAdmin(jwtUser: JwtUser) {
    if (!jwtUser || jwtUser.role !== 2) {
      throw new ForbiddenException('Only Company Admin can manage supervisors');
    }
  }

  private generateStrongPassword(): string {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const all = upper + lower + numbers;

    const result = [
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      numbers[Math.floor(Math.random() * numbers.length)],
    ];

    for (let i = result.length; i < 10; i++) {
      result.push(all[Math.floor(Math.random() * all.length)]);
    }

    return result.sort(() => Math.random() - 0.5).join('');
  }

  private generateNextCode(lastCode?: string): string {
    if (!lastCode) return 'SUP-001';
    const num = parseInt(lastCode.replace('SUP-', ''), 10) + 1;
    return `SUP-${String(num).padStart(3, '0')}`;
  }

  // -------------------------------------------------------------
  // Ensure dynamic supervisors table exists
  // -------------------------------------------------------------
  // private async ensureSupervisorsTable(storyId: string): Promise<string> {
  //   const tableName = `${storyId}_supervisors`;
  //   const qr = this.dataSource.createQueryRunner();
  //   await qr.connect();

  //   const exists = await qr.hasTable(tableName);
  //   if (!exists) {
  //     await qr.query(`
  //       CREATE TABLE \`${tableName}\` (
  //         id INT PRIMARY KEY AUTO_INCREMENT,
  //         Story_id VARCHAR(50),
  //         first_name VARCHAR(255),
  //         last_name VARCHAR(255),
  //         email VARCHAR(255),
  //         phone VARCHAR(50),
  //         comp_story_id VARCHAR(50)
  //       );
  //     `);
  //   }

  //   await qr.release();
  //   return tableName;
  // }

  private async ensureSupervisorsTable(storyId: string): Promise<string> {
  const tableName = `${storyId}_supervisors`;
  const qr = this.dataSource.createQueryRunner();
  await qr.connect();

  try {
    const exists = await qr.hasTable(tableName);
    if (!exists) {
      await qr.query(`
        CREATE TABLE \`${tableName}\` (
          id INT PRIMARY KEY AUTO_INCREMENT,
          Story_id VARCHAR(50),
          first_name VARCHAR(255),
          last_name VARCHAR(255),
          email VARCHAR(255),
          phone VARCHAR(50),
          comp_story_id VARCHAR(50)
        );
      `);
    }

    return tableName;
  } finally {
    await qr.release();  // ALWAYS
  }
}


  // -------------------------------------------------------------
  // CREATE SUPERVISOR
  // -------------------------------------------------------------
  async create(dto: CreateSupervisorsDto, jwtUser: JwtUser) {
  this.checkCompanyAdmin(jwtUser);
  const storyId = jwtUser.story_id;

  try {
    // Check if email already exists
    const existingUser = await this.userRepo.findOne({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException(
        `Email '${dto.email}' is already in use. Please use a different email address.`,
      );
    }

    const rawPassword = this.generateStrongPassword();
    const hashed = await bcrypt.hash(rawPassword, 10);

    // Dynamic table logic
    const tableName = await this.ensureSupervisorsTable(storyId);

    const lastRow = await this.dataSource.query(
      `SELECT Story_id FROM \`${tableName}\` ORDER BY id DESC LIMIT 1`,
    );
    const lastCode = lastRow?.[0]?.Story_id;
    const nextCode = this.generateNextCode(lastCode);

    // Create login user
    const newUser = this.userRepo.create({
      email: dto.email,
      Story_id: nextCode,
      password: hashed,
      role: 4, // Supervisor
      Comp_Story_id: storyId,
    });

    await this.userRepo.save(newUser);

    await this.dataSource.query(
      `
      INSERT INTO \`${tableName}\`
      (Story_id, first_name, last_name, email, phone, comp_story_id)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        nextCode,
        dto.firstName,
        dto.lastName,
        dto.email,
        dto.phone ?? null,
        storyId,
      ],
    );

    // Send account email to Supervisor
const loginUrl = 'http://localhost:5173/login'; // 🔁 change this

const emailHtml = `
  <h2>Welcome to the System</h2>
  <p>Hello ${dto.firstName},</p>
  <p>Your Supervisor account has been created.</p>
  <p><strong>Login Details:</strong></p>
  <ul>
    <li>Email: ${dto.email}</li>
    <li>Temporary Password: ${rawPassword}</li>
  </ul>
  <p>You can login here: <a href="${loginUrl}">${loginUrl}</a></p>
  <p>Please change your password after first login.</p>
  <br/>
  <small>If you did not expect this email, please contact your administrator.</small>
`;

try {
  await this.mailgunService.sendEmail(
    dto.email,
    'Your Supervisor Account Has Been Created',
    emailHtml,
  );
} catch (err) {
  console.error('Supervisor email send failed:', err.message);
  // Do NOT fail creation if email fails
}


    return {
      message: 'Supervisor created successfully',
      supervisorCode: nextCode,
      originalPassword: rawPassword,
    };
  } catch (error) {
    // Handle duplicate email error from database
    if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
      throw new ConflictException(
        `Email '${dto.email}' is already in use. Please use a different email address.`,
      );
    }

    // If it's already a known exception, re-throw it
    if (
      error instanceof ConflictException ||
      error instanceof BadRequestException ||
      error instanceof ForbiddenException
    ) {
      throw error;
    }

    // Log unexpected errors
    console.error('Error creating supervisor:', error);
    throw new BadRequestException(
      'Failed to create supervisor. Please try again or contact support.',
    );
  }
}

  // -------------------------------------------------------------
  // GET ALL SUPERVISORS
  // -------------------------------------------------------------
  async findAll(jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const table = `${jwtUser.story_id}_supervisors`;
    return this.dataSource.query(`SELECT * FROM \`${table}\` ORDER BY id ASC`);
  }

  // -------------------------------------------------------------
  // GET ONE SUPERVISOR
  // -------------------------------------------------------------
  async findOne(storyId: string, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const table = `${jwtUser.story_id}_supervisors`;

    const rows = await this.dataSource.query(
      `SELECT * FROM \`${table}\` WHERE Story_id=?`,
      [storyId],
    );

    if (!rows.length) throw new NotFoundException('Supervisor not found');
    return rows[0];
  }

  // -------------------------------------------------------------
  // UPDATE SUPERVISOR
  // -------------------------------------------------------------
 async updateByStoryId(
  storyId: string,
  dto: UpdateSupervisorsDto,
  jwtUser: JwtUser,
) {
  this.checkCompanyAdmin(jwtUser);

  const table = `${jwtUser.story_id}_supervisors`;

  // Ensure supervisor exists
  await this.findOne(storyId, jwtUser);

  const fields: string[] = [];
  const values: any[] = [];

  // Build dynamic update fields (PATCH behavior)
  if (dto.firstName !== undefined) {
    fields.push('first_name = ?');
    values.push(dto.firstName);
  }

  if (dto.lastName !== undefined) {
    fields.push('last_name = ?');
    values.push(dto.lastName);
  }

  if (dto.email !== undefined) {
    fields.push('email = ?');
    values.push(dto.email);
  }

  if (dto.phone !== undefined) {
    fields.push('phone = ?');
    values.push(dto.phone);
  }

  // If no fields provided → reject request
  if (!fields.length) {
    throw new BadRequestException('No fields provided for update');
  }

  values.push(storyId);

  // Update supervisor dynamic table
  await this.dataSource.query(
    `UPDATE \`${table}\` SET ${fields.join(', ')} WHERE Story_id = ?`,
    values,
  );

  // Sync email with login table if it was changed
  if (dto.email !== undefined) {
    await this.userRepo.update(
      { Story_id: storyId },
      { email: dto.email },
    );
  }

  // Fetch updated data
  const updated = await this.findOne(storyId, jwtUser);

  return {
    message: 'Supervisor updated successfully',
    updated,
  };
}


  // -------------------------------------------------------------
  // DELETE SUPERVISOR
  // -------------------------------------------------------------
  async removeByStoryId(storyId: string, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const table = `${jwtUser.story_id}_supervisors`;

    const existing = await this.findOne(storyId, jwtUser);

    // Delete login user
    const user = await this.userRepo.findOne({
      where: { Story_id: existing.Story_id },
    });
    if (user) await this.userRepo.remove(user);

    // Delete from dynamic table
    await this.dataSource.query(`DELETE FROM \`${table}\` WHERE Story_id=?`, [
      storyId,
    ]);

    return { message: 'Supervisor deleted successfully' };
  }

  // -------------------------------------------------------------
  // ACTIVATE / DEACTIVATE SUPERVISOR
  // -------------------------------------------------------------
  async companyActivateDeactivate(story_id: string, jwtUser: JwtUser) {
    this.checkCompanyAdmin(jwtUser);

    const user = await this.userRepo.findOne({ where: { Story_id: story_id } });

    if (!user) throw new NotFoundException('Supervisor user not found');

    const newStatus = !user.isActive;

    await this.userRepo.update({ Story_id: story_id }, { isActive: newStatus });

    return {
      message: `Supervisor ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}
