import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsController } from './supervisors.controller';
import { SupervisorsService } from '../../../service/Company/Supervisors/supervisors.service';

describe('SupervisorsController', () => {
  let controller: SupervisorsController;

  const mockSupervisorsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    updateByStoryId: jest.fn(),
    removeByStoryId: jest.fn(),
    companyActivateDeactivate: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SupervisorsController],
      providers: [
        {
          provide: SupervisorsService,
          useValue: mockSupervisorsService,
        },
      ],
    }).compile();

    controller = module.get<SupervisorsController>(SupervisorsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
