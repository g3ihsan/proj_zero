import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { User } from '../entity/user.entity';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { InjectRepository } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { SendGridService } from '../../sendgrid/sendgrid.service';

@Injectable()
export class PasswordresetService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(PasswordResetToken)
    private resetRepo: Repository<PasswordResetToken>,
    private readonly sendGridService: SendGridService,
  ) {}

  // -------------------------
  // REQUEST PASSWORD RESET
  // -------------------------
  async requestPasswordReset(email: string) {
    const user = await this.userRepo.findOne({ where: { email } });

    // Always respond the same, even if email doesn't exist
    const genericResponse = {
      message:
        'If an account exists for this email, a reset link has been sent.',
    };

    if (!user) return genericResponse;

    // Generate secure random token
    const token = crypto.randomBytes(32).toString('hex');

    // Hash token before saving
    const hashed = await bcrypt.hash(token, 10);

    // Token expires in 1 hour
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    // Save token in DB
    await this.resetRepo.save({
      Story_id: user.Story_id,
      hashedToken: hashed,
      expiresAt,
    });

    // Send email with reset link
    const resetLink = `https://app.example.com/reset-password?token=${token}`;

    await this.sendGridService.sendEmail(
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

    return genericResponse;
  }

  // -------------------------
  // VERIFY TOKEN
  // -------------------------
  async verifyResetToken(token: string) {
    const records = await this.resetRepo.find();

    for (const record of records) {
      const match = await bcrypt.compare(token, record.hashedToken);

      if (match) {
        if (record.expiresAt < new Date()) {
          throw new Error('Token expired');
        }

        return record.Story_id;
      }
    }

    throw new Error('Invalid token');
  }

  // -------------------------
  // RESET PASSWORD
  // -------------------------
  async resetPassword(token: string, newPassword: string) {
    const userId = await this.verifyResetToken(token);

    // Update user password
    await this.userRepo.update(userId, {
      password: await bcrypt.hash(newPassword, 10),
    });

    // Delete all tokens for this user (cleanup)
    await this.resetRepo.delete({ Story_id: userId });

    return { message: 'Password successfully reset' };
  }
}
