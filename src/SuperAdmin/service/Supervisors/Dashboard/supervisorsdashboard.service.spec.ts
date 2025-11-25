import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsdashboardService } from './supervisorsdashboard.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from 'src/SuperAdmin/entity/company.entity';
import { User } from 'src/SuperAdmin/entity/user.entity';

describe('SupervisorsdashboardService', () => {
  let service: SupervisorsdashboardService;

  const mockCompanyRepo = {};
  const mockUserRepo = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupervisorsdashboardService,
        { provide: getRepositoryToken(Company), useValue: mockCompanyRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<SupervisorsdashboardService>(
      SupervisorsdashboardService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
