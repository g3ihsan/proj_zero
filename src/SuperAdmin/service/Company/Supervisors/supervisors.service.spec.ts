import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsService } from './supervisors.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../user-login.service';
import { DataSource } from 'typeorm';

describe('SupervisorsService', () => {
  let service: SupervisorsService;

  const mockUserRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn().mockReturnValue({
      connect: jest.fn(),
      release: jest.fn(),
      hasTable: jest.fn().mockResolvedValue(false),
      query: jest.fn(),
    }),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupervisorsService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<SupervisorsService>(SupervisorsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
