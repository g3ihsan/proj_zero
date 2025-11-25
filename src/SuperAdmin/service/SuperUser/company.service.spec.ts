import { Test, TestingModule } from '@nestjs/testing';
import { CompanyService } from '../SuperUser/company.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from '../../entity/company.entity';
import { User } from '../../entity/user.entity';

describe('CompanyService', () => {
  let service: CompanyService;

  const mockCompanyRepo = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    delete: jest.fn(),
  };

  const mockUserRepo = {
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompanyService,
        {
          provide: getRepositoryToken(Company),
          useValue: mockCompanyRepo,
        },
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
      ],
    }).compile();

    service = module.get<CompanyService>(CompanyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
