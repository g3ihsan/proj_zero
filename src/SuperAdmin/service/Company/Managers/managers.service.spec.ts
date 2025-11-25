import { Test, TestingModule } from '@nestjs/testing';
import { ManagersService } from './managers.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../user-login.service';
import { DataSource } from 'typeorm';

describe('ManagersService', () => {
  let service: ManagersService;

  const mockRepo = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn().mockReturnValue({
      connect: jest.fn(),
      release: jest.fn(),
      hasTable: jest.fn().mockResolvedValue(true),
      query: jest.fn(),
    }),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagersService,

        {
          provide: getRepositoryToken(User),
          useValue: { ...mockRepo },
        },

        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<ManagersService>(ManagersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
