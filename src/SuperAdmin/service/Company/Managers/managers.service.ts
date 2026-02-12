import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { CreateManagerDto } from '../../../dto/login-user/CreateManagerDto.dto';
import { UpdateManagerDto } from '../../../dto/login-user/UpdateManagerDto.dto';
import * as bcrypt from 'bcrypt';
import { User } from '../../user-login.service';
import { MailgunService } from 'src/mailgun/mailgun.service';

interface JwtUser {
  story_id: string;
  role: number;
}

@Injectable()
export class ManagersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly dataSource: DataSource,

    private readonly mailgunService: MailgunService
  ) {}

  // -------------------------------------------------------------
  private checkSuperAdmin(jwtUser: JwtUser) {
    if (!jwtUser || jwtUser.role !== 2) {
      throw new ForbiddenException('Only Company Admin can manage managers');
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
    if (!lastCode) return 'MANA-001';
    const num = parseInt(lastCode.replace('MANA-', ''), 10) + 1;
    return `MANA-${String(num).padStart(3, '0')}`;
  }

  // -------------------------------------------------------------
  // Ensure dynamic manager table exists
  // -------------------------------------------------------------
  // private async ensureManagerTable(storyId: string): Promise<string> {
  //   const tableName = `${storyId}_managers`;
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

  private async ensureManagerTable(storyId: string): Promise<string> {
  const tableName = `${storyId}_managers`;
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
    await qr.release();  // EVEN IF CREATE FAILS
  }
}


  // -------------------------------------------------------------
  // CREATE MANAGER (Dynamic table + User table)
  // -------------------------------------------------------------
  async create(dto: CreateManagerDto, jwtUser: JwtUser) {
  this.checkSuperAdmin(jwtUser);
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

    // Create user login
    const rawPassword = this.generateStrongPassword();
    const hashed = await bcrypt.hash(rawPassword, 10);

    // Dynamic table logic
    const tableName = await this.ensureManagerTable(storyId);

    const lastRow = await this.dataSource.query(
      `SELECT Story_id FROM \`${tableName}\` ORDER BY id DESC LIMIT 1`,
    );
    const lastCode = lastRow?.[0]?.Story_id;
    const nextCode = this.generateNextCode(lastCode);

    const newUser = this.userRepo.create({
      email: dto.email,
      Story_id: nextCode,
      password: hashed,
      role: 3,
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

    // Send account email to manager
const loginUrl = 'http://localhost:5173/login'; // 🔁 change this

const emailHtml = `
  <h2>Welcome to the System</h2>
  <p>Hello ${dto.firstName},</p>
  <p>Your Manager account has been created.</p>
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
    'Your Manager Account Has Been Created',
    emailHtml,
  );
} catch (err) {
  console.error('Manager email send failed:', err.message);
  // Do NOT fail creation if email fails
}


    return {
      message: 'Manager created successfully',
      managerCode: nextCode,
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
    console.error('Error creating manager:', error);
    throw new BadRequestException(
      'Failed to create manager. Please try again or contact support.',
    );
  }
}

  // -------------------------------------------------------------
  // GET ALL MANAGERS FROM DYNAMIC TABLE
  // -------------------------------------------------------------
  async findAll(jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);

    const table = `${jwtUser.story_id}_managers`;

    return this.dataSource.query(`SELECT * FROM \`${table}\` ORDER BY id ASC`);
  }

  // -------------------------------------------------------------
  // GET SINGLE MANAGER FROM DYNAMIC TABLE
  // -------------------------------------------------------------
  async findOne(storyId: string, jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);

    const table = `${jwtUser.story_id}_managers`;

    const rows = await this.dataSource.query(
      `SELECT * FROM \`${table}\` WHERE Story_id=?`,
      [storyId],
    );

    if (!rows.length) throw new NotFoundException('Manager not found');
    return rows[0];
  }

  // -------------------------------------------------------------
  // UPDATE MANAGER (Dynamic table only)
  // -------------------------------------------------------------
 async updateByStoryId(
  storyId: string,
  dto: UpdateManagerDto,
  jwtUser: JwtUser,
) {
  this.checkSuperAdmin(jwtUser);
  const table = `${jwtUser.story_id}_managers`;

  await this.findOne(storyId, jwtUser);

  const fields: string[] = [];
  const values: any[] = [];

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

  if (!fields.length) {
    throw new BadRequestException('No fields provided for update');
  }

  values.push(storyId);

  await this.dataSource.query(
    `UPDATE \`${table}\` SET ${fields.join(', ')} WHERE Story_id = ?`,
    values,
  );

  //  SYNC EMAIL TO LOGIN TABLE
  if (dto.email !== undefined) {
    await this.userRepo.update(
      { Story_id: storyId },
      { email: dto.email },
    );
  }

  const updated = await this.findOne(storyId, jwtUser);

  return {
    message: 'Manager updated successfully',
    updated,
  };
}


  // -------------------------------------------------------------
  // DELETE MANAGER (Dynamic table + User table)
  // -------------------------------------------------------------
  async removeByStoryId(storyId: string, jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);

    const table = `${jwtUser.story_id}_managers`;

    const existing = await this.findOne(storyId, jwtUser);

    // Delete user login
    const user = await this.userRepo.findOne({
      where: { Story_id: existing.Story_id },
    });
    if (user) await this.userRepo.remove(user);

    // Delete from dynamic table
    await this.dataSource.query(`DELETE FROM \`${table}\` WHERE Story_id=?`, [
      storyId,
    ]);

    return { message: 'Manager deleted successfully' };
  }

  async companyActivateDeactivate(story_id: string, jwtUser: JwtUser) {
    this.checkSuperAdmin(jwtUser);
    const user = await this.userRepo.findOne({ where: { Story_id: story_id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Toggle isActive (true → false, false → true)
    const newStatus = !user.isActive;

    await this.userRepo.update({ Story_id: story_id }, { isActive: newStatus });

    return {
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
      status: newStatus,
    };
  }
}
