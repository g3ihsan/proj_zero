import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class UserLoginService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  // PASSWORD RULE VALIDATION
  private validatePasswordRules(password: string) {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d@$!%*?&]{8,}$/;
    return regex.test(password);
  }

  // LOGIN ATTEMPT CHECK SYSTEM
  private async checkLoginAttempts(user: User) {
    const MAX_ATTEMPTS = 5;
    const LOCK_TIME = 60 * 1000; // 1 minute

    if (user.lock_until && user.lock_until > new Date()) {
      const remaining = Math.ceil(
        (user.lock_until.getTime() - Date.now()) / 1000,
      );
      throw new ForbiddenException(
        `Too many failed attempts. Try again after ${remaining} seconds`,
      );
    }

    if (user.failed_attempts >= MAX_ATTEMPTS) {
      user.lock_until = new Date(Date.now() + LOCK_TIME);
      user.failed_attempts = 0;
      await this.userRepo.save(user);
      throw new ForbiddenException(
        'Too many failed attempts. You can try again after 1 minute.',
      );
    }
  }

  private async recordFailedAttempt(user: User) {
    user.failed_attempts += 1;
    if (user.failed_attempts >= 5) {
      user.lock_until = new Date(Date.now() + 60 * 1000);
    }
    await this.userRepo.save(user);
  }

  private async resetLoginAttempts(user: User) {
    user.failed_attempts = 0;
    user.lock_until = null;
    await this.userRepo.save(user);
  }

  // VALIDATE USER
  async validateUser(email: string, password: string, req: Request) {
    if (!this.validatePasswordRules(password)) {
      throw new BadRequestException(
        'Password must have 8 chars, 1 uppercase, 1 lowercase, 1 number.',
      );
    }

    const user = await this.userRepo.findOne({ where: { email } });
    if (!user) return null;

    if (user.status === false) {
      throw new ForbiddenException(
        'Your account is deactivated. Contact admin.',
      );
    }

    await this.checkLoginAttempts(user);

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await this.recordFailedAttempt(user);
      return null;
    }

    await this.resetLoginAttempts(user);

    // Device restriction (role 4 — supervisors mobile only)
    const userAgentHeader = req.headers['user-agent'];
    const userAgent: string = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : (userAgentHeader ?? '');
    const isMobile = /android|iphone|ipad|ipod|mobile/i.test(userAgent);

    if (user.role === 4 && !isMobile) {
      throw new ForbiddenException(
        'This account can only be accessed from a mobile device.',
      );
    }

    return user;
  }

  // ROLE NAME MAPPING
  private getRoleName(roleNumber: number): string {
    const roleMap: Record<number, string> = {
      1: 'Super Admin',
      2: 'Company Admin',
      3: 'Manager',
      4: 'Supervisor',
      5: 'User',
    };
    return roleMap[roleNumber] || 'Unknown';
  }

  // ACCESS TOKEN
  generateAccessToken(user: User) {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      role_name: this.getRoleName(user.role),
      story_id: user.story_id,
      comp_id: user.comp_id,
    });
  }

  // REFRESH TOKEN
  async generateRefreshToken(user: User) {
    const refreshToken = this.jwtService.sign(
      { sub: user.id },
      {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      },
    );

    const hashed = await bcrypt.hash(refreshToken, 10);
    await this.userRepo.update(user.id, { refresh_token: hashed });

    return refreshToken;
  }

  // LOGIN
  async login(user: User) {
    const refreshToken = await this.generateRefreshToken(user);
    return {
      accessToken: this.generateAccessToken(user),
      refreshToken,
    };
  }

  // REFRESH TOKEN
  async refreshToken(userId: number, refreshToken: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.refresh_token) {
      throw new UnauthorizedException('Refresh token missing');
    }

    const isValid = await bcrypt.compare(refreshToken, user.refresh_token);
    if (!isValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.login(user);
  }

  // LOGOUT
  async logout(userId: number) {
    await this.userRepo.update(userId, { refresh_token: null });
    return { message: 'Logged out successfully' };
  }

  decodeToken(token: string) {
    try {
      return this.jwtService.decode(token);
    } catch {
      return null;
    }
  }
}

export { User };