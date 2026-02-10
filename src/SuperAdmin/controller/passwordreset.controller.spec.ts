import { Test, TestingModule } from '@nestjs/testing';
import { PasswordresetController } from './passwordreset.controller';
import { PasswordresetService } from '../service/passwordreset.service';

describe('PasswordresetController', () => {
  let controller: PasswordresetController;
  let service: PasswordresetService;

  const mockPasswordResetService = {
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PasswordresetController],
      providers: [
        {
          provide: PasswordresetService,
          useValue: mockPasswordResetService,
        },
      ],
    }).compile();

    controller = module.get<PasswordresetController>(PasswordresetController);
    service = module.get<PasswordresetService>(PasswordresetService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // -----------------------------
  // FORGOT PASSWORD
  // -----------------------------
  describe('forgotPassword', () => {
    it('should call requestPasswordReset with email', async () => {
      const email = 'test@mail.com';
      mockPasswordResetService.requestPasswordReset.mockResolvedValue({
        message: 'Reset link sent',
      });

      const result = await controller.forgotPassword(email);

      expect(service.requestPasswordReset).toHaveBeenCalledWith(email);
      expect(result).toEqual({ message: 'Reset link sent' });
    });
  });

  // -----------------------------
  // RESET PASSWORD
  // -----------------------------
  describe('resetPassword', () => {
    it('should call resetPassword with token and new password', async () => {
      const token = 'reset-token-123';
      const newPassword = 'NewStrongPassword@123';

      mockPasswordResetService.resetPassword.mockResolvedValue({
        message: 'Password reset successful',
      });

      const result = await controller.resetPassword(token, newPassword);

      expect(service.resetPassword).toHaveBeenCalledWith(token, newPassword);
      expect(result).toEqual({ message: 'Password reset successful' });
    });
  });
});
