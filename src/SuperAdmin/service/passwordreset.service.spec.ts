import { Test, TestingModule } from '@nestjs/testing';
import { PasswordresetService } from './passwordreset.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../entity/user.entity';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { SendGridService } from '../../sendgrid/sendgrid.service';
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

class MockSendGridService {
  sendEmail = jest.fn();
}

describe('PasswordresetService', () => {
  let service: PasswordresetService;
  let sendGrid: MockSendGridService;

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
        { provide: SendGridService, useClass: MockSendGridService },
      ],
    }).compile();

    service = module.get<PasswordresetService>(PasswordresetService);
    sendGrid = module.get(SendGridService);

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
      mockUserRepo.findOne.mockResolvedValue({ Story_id: 'EMP-1', email: 'a@mail.com' });
      (crypto.randomBytes as jest.Mock).mockReturnValue(Buffer.from('token123'));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedToken');

      const res = await service.requestPasswordReset('a@mail.com');

      expect(mockResetRepo.save).toHaveBeenCalled();
      expect(sendGrid.sendEmail).toHaveBeenCalled();
      expect(res.message).toContain('If an account exists');
    });

    it('still returns generic response if email sending fails', async () => {
      mockUserRepo.findOne.mockResolvedValue({ Story_id: 'EMP-1', email: 'a@mail.com' });
      (crypto.randomBytes as jest.Mock).mockReturnValue(Buffer.from('token123'));
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedToken');
      sendGrid.sendEmail.mockRejectedValue(new Error('Send fail'));

      const res = await service.requestPasswordReset('a@mail.com');
      expect(res.message).toContain('If an account exists');
    });
  });

  // ================= VERIFY TOKEN =================
  describe('verifyResetToken', () => {
    it('throws if token missing', async () => {
      await expect(service.verifyResetToken('')).rejects.toThrow(BadRequestException);
    });

    it('throws if token invalid', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashedToken: 'hash1', expiresAt: new Date(Date.now() + 1000), Story_id: 'EMP-1' },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.verifyResetToken('wrong')).rejects.toThrow('Invalid token');
    });

    it('throws if token expired', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashedToken: 'hash1', expiresAt: new Date(Date.now() - 1000), Story_id: 'EMP-1' },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(service.verifyResetToken('token')).rejects.toThrow('Token expired');
      expect(mockResetRepo.delete).toHaveBeenCalled();
    });

    it('returns Story_id when token valid', async () => {
      mockResetRepo.find.mockResolvedValue([
        { id: 1, hashedToken: 'hash1', expiresAt: new Date(Date.now() + 1000), Story_id: 'EMP-1' },
      ]);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const storyId = await service.verifyResetToken('token');
      expect(storyId).toBe('EMP-1');
    });
  });

  // ================= RESET PASSWORD =================
  describe('resetPassword', () => {
    beforeEach(() => {
      jest.spyOn(service, 'verifyResetToken').mockResolvedValue('EMP-1');
    });

    it('throws if password too short', async () => {
      await expect(service.resetPassword('t', 'Short1'))
        .rejects.toThrow('at least 8 characters');
    });

    it('throws if password same as old', async () => {
      mockUserRepo.findOne.mockResolvedValue({ password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(service.resetPassword('token', 'OldPass1'))
        .rejects.toThrow('cannot be the same');
    });

    it('throws if user not found', async () => {
      mockUserRepo.findOne.mockResolvedValue(null);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.resetPassword('token', 'NewPass1'))
        .rejects.toThrow(NotFoundException);
    });

    it('updates password successfully', async () => {
      mockUserRepo.findOne.mockResolvedValue({ password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHash');

      const res = await service.resetPassword('token', 'NewPass1');

      expect(mockUserRepo.update).toHaveBeenCalled();
      expect(mockResetRepo.delete).toHaveBeenCalled();
      expect(res.message).toBe('Password successfully reset');
    });

    it('throws if DB update fails', async () => {
      mockUserRepo.findOne.mockResolvedValue({ password: 'oldHash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHash');
      mockUserRepo.update.mockRejectedValue(new Error());

      await expect(service.resetPassword('token', 'NewPass1'))
        .rejects.toThrow(InternalServerErrorException);
    });
  });
});
