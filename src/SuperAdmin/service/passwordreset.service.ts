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

  // configurable: token expiry in ms (default 1 hour)
  private readonly TOKEN_TTL_MS = 60 * 60 * 1000;

  // small common passwords list — expand as needed or load from file
  private readonly commonPasswords = new Set([
    '123456',
    'password',
    '12345678',
    'qwerty',
    'abc123',
    '111111',
    '123123',
    'iloveyou',
    'admin',
    'letmein',
  ]);

  // -------------------------
  // REQUEST PASSWORD RESET
  // -------------------------
  async requestPasswordReset(email: string) {
    const user = await this.userRepo.findOne({ where: { email } });

    // Always respond with the same generic message to avoid enumeration
    const genericResponse = {
      message:
        'If an account exists for this email, a reset link has been sent.',
    };

    if (!user) return genericResponse;

    // Generate secure random token (plain token to send to user)
    const token = crypto.randomBytes(32).toString('hex');

    // Hash token before saving
    const hashed = await bcrypt.hash(token, 10); // 12 rounds recommended

    // Token expiration
    const expiresAt = new Date(Date.now() + this.TOKEN_TTL_MS);

    // Save token row (single token per user is OK, or allow multiple)
    await this.resetRepo.save({
      Story_id: user.Story_id,
      hashedToken: hashed,
      expiresAt,
    });

    // Build reset link (client will POST back token + new password)
    // const resetLink = `https://app.example.com/reset-password?token=${token}`;
    const resetLink = `http://192.168.29.159:5173/reset-password?token=${token}`;

    // Send email via Mailgun (errors should not expose user existence)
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
      // Log server-side, but still return generic response to caller
      console.error('Mailgun send error:', err);
    }

    return genericResponse;
  }

  // -------------------------
  // VERIFY TOKEN (returns Story_id)
  // -------------------------
  async verifyResetToken(token: string): Promise<string> {
    if (!token) throw new BadRequestException('Token is required');

    // Fetch tokens (small scale). If table large, add index or store token id.
    const records = await this.resetRepo.find();

    for (const record of records) {
      // Compare supplied plain token with hashedToken
      const match = await bcrypt.compare(token, record.hashedToken);
      if (match) {
        // check expiration
        if (record.expiresAt < new Date()) {
          // delete expired token to cleanup
          try {
            await this.resetRepo.delete({ id: record.id });
          } catch (e) {
            console.error('Failed to delete expired token', e);
          }
          throw new BadRequestException('Token expired');
        }
        // valid token — return associated Story_id
        return record.Story_id;
      }
    }

    throw new BadRequestException('Invalid token');
  }

  // -------------------------
  // PASSWORD VALIDATION
  // -------------------------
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

    if (this.commonPasswords.has(newPassword)) {
      throw new BadRequestException('Password is too common');
    }
  }

  // -------------------------
  // RESET PASSWORD (single-use token)
  // -------------------------
  async resetPassword(token: string, newPassword: string) {
    // 1) validate rules
    this.validatePasswordRules(newPassword);

    // 2) verify token & get Story_id
    const storyId = await this.verifyResetToken(token);

    // 3) find user by Story_id
    const user = await this.userRepo.findOne({ where: { Story_id: storyId } });
    if (!user) throw new NotFoundException('User not found');

    // 4) ensure not same as last password
    const isSameAsOld = await bcrypt.compare(newPassword, user.password);
    if (isSameAsOld) {
      throw new BadRequestException(
        'New password cannot be the same as the previous password',
      );
    }

    // 5) update password and hash
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    try {
      await this.userRepo.update(
        { Story_id: storyId },
        { password: hashedPassword },
      );
    } catch (err) {
      console.error('Failed to update user password', err);
      throw new InternalServerErrorException('Failed to update password');
    }

    // 6) delete (invalidate) all tokens for this user (single use)
    try {
      await this.resetRepo.delete({ Story_id: storyId });
    } catch (err) {
      console.error('Failed to delete password reset tokens', err);
      // Not fatal for user — password already changed. continue.
    }

    return { message: 'Password successfully reset' };
  }
}