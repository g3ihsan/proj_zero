import { Test, TestingModule } from '@nestjs/testing';
import { PasswordresetService } from './passwordreset.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../entity/user.entity';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { SendGridService } from '../../sendgrid/sendgrid.service';

class MockSendGridService {
  sendEmail = jest.fn();
}

describe('PasswordresetService', () => {
  let service: PasswordresetService;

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
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
        {
          provide: getRepositoryToken(PasswordResetToken),
          useValue: mockResetRepo,
        },
        {
          provide: SendGridService,
          useClass: MockSendGridService,
        },
      ],
    }).compile();

    service = module.get<PasswordresetService>(PasswordresetService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
