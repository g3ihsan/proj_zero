import { Test, TestingModule } from '@nestjs/testing';
import { PasswordresetService } from './passwordreset.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../entity/user.entity';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { MailgunService } from '../../mailgun/mailgun.service';
import {
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

jest.mock('crypto', () => ({
  randomBytes: jest.fn(),
}));

import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

class MockMailgunService {
  sendEmail = jest.fn();
}

describe('PasswordresetService', () => {
  let service: PasswordresetService;
  let mailgun: MockMailgunService;

  const mockUserRepo = {
    findOne: jest.fn(),
    update: jest.fn(),
  };

  const mockResetRepo = {
    save: jest.fn(),
    find: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PasswordresetService,
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: getRepositoryToken(PasswordResetToken), useValue: mockResetRepo },
        { provide: MailgunService, useClass: MockMailgunService },
      ],
    }).compile();

    service = module.get<PasswordresetService>(PasswordresetService);
    mailgun = module.get(MailgunService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ================= REQUEST RESET =================
  describe('requestPasswordReset', () => {
    it('returns generic response if user not found', async () => {
      mockUserRepo.findOne.mockResolvedValue(null);

      const res = await service.requestPasswordReset('no@mail.com');
      expect(res.message).toContain('If an account exists');
    });

    it('creates token and sends email when user exists', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 1, email: 'a@mail.com' });
      (crypto.randomBytes as jest.Mock).mockReturnValue(Buffer.from('token123'));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedToken');
      mockResetRepo.save.mockResolvedValue({});

      const res = await service.requestPasswordReset('a@mail.com');

      expect(mockResetRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 1,
          hashed_token: 'hashedToken',
          expires_at: expect.any(Date),
        }),
      );
      expect(mailgun.sendEmail).toHaveBeenCalled();
      expect(res.message).toContain('If an account exists');
    });

    it('still returns generic response if email sending fails', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 1, email: 'a@mail.com' });
      (crypto.randomBytes as jest.Mock).mockReturnValue(Buffer.from('token123'));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedToken');
      mockResetRepo.save.mockResolvedValue({});
      mailgun.sendEmail.mockRejectedValue(new Error('Send fail'));

      const res = await service.requestPasswordReset('a@mail.com');
      expect(res.message).toContain('If an account exists');
    });
  });

  // ================= VERIFY TOKEN =================
  describe('verifyResetToken', () => {
    it('throws BadRequestException if token is empty string', async () => {
      await expect(service.verifyResetToken('')).rejects.toThrow(BadRequestException);
    });

    it('throws "Invalid token" when no record matches', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashed_token: 'hash1', expires_at: new Date(Date.now() + 1000), user_id: 5 },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.verifyResetToken('wrong')).rejects.toThrow('Invalid token');
    });

    it('throws "Token expired" and deletes record when token is expired', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashed_token: 'hash1', expires_at: new Date(Date.now() - 1000), user_id: 5 },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockResetRepo.delete.mockResolvedValue({});

      await expect(service.verifyResetToken('token')).rejects.toThrow('Token expired');
      expect(mockResetRepo.delete).toHaveBeenCalledWith({ id: 1 });
    });

    it('returns user_id (number) when token is valid', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashed_token: 'hash1', expires_at: new Date(Date.now() + 60000), user_id: 42 },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const userId = await service.verifyResetToken('token');
      expect(userId).toBe(42);
    });

    it('handles delete failure on expired token gracefully (still throws TokenExpired)', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashed_token: 'hash1', expires_at: new Date(Date.now() - 1000), user_id: 5 },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockResetRepo.delete.mockRejectedValue(new Error('DB error'));

      await expect(service.verifyResetToken('token')).rejects.toThrow('Token expired');
    });
  });

  // ================= PASSWORD VALIDATION (private via resetPassword) =================
  describe('validatePasswordRules (via resetPassword)', () => {
    beforeEach(() => {
      jest.spyOn(service, 'verifyResetToken').mockResolvedValue(1);
      mockUserRepo.findOne.mockResolvedValue({ id: 1, password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    });

    it('throws if password is too short (< 8 chars)', async () => {
      await expect(service.resetPassword('t', 'Sh0rt')).rejects.toThrow(
        'at least 8 characters',
      );
    });

    it('throws if password has no uppercase letter', async () => {
      await expect(service.resetPassword('t', 'nouppercase1')).rejects.toThrow(
        'uppercase letter',
      );
    });

    it('throws if password has no lowercase letter', async () => {
      await expect(service.resetPassword('t', 'NOLOWERCASE1')).rejects.toThrow(
        'lowercase letter',
      );
    });

    it('throws if password has no number', async () => {
      await expect(service.resetPassword('t', 'NoNumbers!')).rejects.toThrow('number');
    });

    it('throws if password is a common password', async () => {
      await expect(service.resetPassword('t', 'Password1')).rejects.toThrow('too common');
    });
  });

  // ================= RESET PASSWORD =================
  describe('resetPassword', () => {
    beforeEach(() => {
      jest.spyOn(service, 'verifyResetToken').mockResolvedValue(1);
    });

    it('throws NotFoundException when user is not found after token verification', async () => {
      mockUserRepo.findOne.mockResolvedValue(null);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.resetPassword('token', 'NewPass1A')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when new password is same as old password', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 1, password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true); // same password

      await expect(service.resetPassword('token', 'OldPass1A')).rejects.toThrow(
        'cannot be the same',
      );
    });

    it('updates password and deletes all reset tokens on success', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 1, password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHash');
      mockUserRepo.update.mockResolvedValue({});
      mockResetRepo.delete.mockResolvedValue({});

      const res = await service.resetPassword('token', 'NewPass1A');

      expect(mockUserRepo.update).toHaveBeenCalledWith({ id: 1 }, { password: 'newHash' });
      expect(mockResetRepo.delete).toHaveBeenCalledWith({ user_id: 1 });
      expect(res.message).toBe('Password successfully reset');
    });

    it('throws InternalServerErrorException when DB update fails', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 1, password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHash');
      mockUserRepo.update.mockRejectedValue(new Error('DB failure'));

      await expect(service.resetPassword('token', 'NewPass1A')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('completes successfully even if token deletion after reset fails', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 1, password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHash');
      mockUserRepo.update.mockResolvedValue({});
      mockResetRepo.delete.mockRejectedValue(new Error('delete fail'));

      const res = await service.resetPassword('token', 'NewPass1A');
      expect(res.message).toBe('Password successfully reset');
    });
  });
});