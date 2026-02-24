import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { User } from '../entity/user.entity';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { InjectRepository } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { MailgunService } from '../../mailgun/mailgun.service';

@Injectable()
export class PasswordresetService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(PasswordResetToken)
    private resetRepo: Repository<PasswordResetToken>,
    private readonly mailgunService: MailgunService,
  ) {}

  private readonly TOKEN_TTL_MS = 60 * 60 * 1000;

  private readonly commonPasswords = new Set([
    '123456',
    'password',
    'password1',
    '12345678',
    'qwerty',
    'abc123',
    '111111',
    '123123',
    'iloveyou',
    'admin',
    'letmein',
  ]);

  // REQUEST PASSWORD RESET
  async requestPasswordReset(email: string) {
    const user = await this.userRepo.findOne({ where: { email } });

    const genericResponse = {
      message:
        'If an account exists for this email, a reset link has been sent.',
    };

    if (!user) return genericResponse;

    const token = crypto.randomBytes(32).toString('hex');
    const hashed = await bcrypt.hash(token, 10);
    const expires_at = new Date(Date.now() + this.TOKEN_TTL_MS);

    await this.resetRepo.save({
      user_id: user.id,
      hashed_token: hashed,
      expires_at,
    });

    const resetLink = `http://192.168.29.159:5173/reset-password?token=${token}`;

    try {
      await this.mailgunService.sendEmail(
        user.email,
        'Reset Your Password',
        `
          <h2>Password Reset</h2>
          <p>If you requested a password reset, click the link below:</p>
          <a href="${resetLink}">Reset Password</a>
          <p>This link is valid for 1 hour.</p>
          <br/>
          <small>If you didn't request this, ignore this email.</small>
        `,
      );
    } catch (err) {
      console.error('Mailgun send error:', err);
    }

    return genericResponse;
  }

  // VERIFY TOKEN (returns user id)
  async verifyResetToken(token: string): Promise<number> {
    if (!token) throw new BadRequestException('Token is required');

    const records = await this.resetRepo.find();

    for (const record of records) {
      const match = await bcrypt.compare(token, record.hashed_token);
      if (match) {
        if (record.expires_at < new Date()) {
          try {
            await this.resetRepo.delete({ id: record.id });
          } catch (e) {
            console.error('Failed to delete expired token', e);
          }
          throw new BadRequestException('Token expired');
        }
        return record.user_id;
      }
    }

    throw new BadRequestException('Invalid token');
  }

  // PASSWORD VALIDATION
  private validatePasswordRules(newPassword: string) {
    if (typeof newPassword !== 'string') {
      throw new BadRequestException('Password must be a string');
    }
    if (newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }
    if (!/[A-Z]/.test(newPassword)) {
      throw new BadRequestException(
        'Password must contain at least one uppercase letter',
      );
    }
    if (!/[a-z]/.test(newPassword)) {
      throw new BadRequestException(
        'Password must contain at least one lowercase letter',
      );
    }
    if (!/[0-9]/.test(newPassword)) {
      throw new BadRequestException(
        'Password must contain at least one number',
      );
    }
    if (this.commonPasswords.has(newPassword.toLowerCase())) {
      throw new BadRequestException('Password is too common');
    }
  }

  // RESET PASSWORD
  async resetPassword(token: string, newPassword: string) {
    this.validatePasswordRules(newPassword);

    const userId = await this.verifyResetToken(token);

    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const isSameAsOld = await bcrypt.compare(newPassword, user.password);
    if (isSameAsOld) {
      throw new BadRequestException(
        'New password cannot be the same as the previous password',
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    try {
      await this.userRepo.update({ id: userId }, { password: hashedPassword });
    } catch (err) {
      console.error('Failed to update user password', err);
      throw new InternalServerErrorException('Failed to update password');
    }

    try {
      await this.resetRepo.delete({ user_id: userId });
    } catch (err) {
      console.error('Failed to delete password reset tokens', err);
    }

    return { message: 'Password successfully reset' };
  }
}
