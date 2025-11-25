import { Test, TestingModule } from '@nestjs/testing';
import { PasswordresetController } from './passwordreset.controller';
import { PasswordresetService } from '../service/passwordreset.service';

describe('PasswordresetController', () => {
  let controller: PasswordresetController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PasswordresetController],
      providers: [
        {
          provide: PasswordresetService,
          useValue: {
            requestPasswordReset: jest.fn(),
            resetPassword: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<PasswordresetController>(PasswordresetController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
