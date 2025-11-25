import { Test, TestingModule } from '@nestjs/testing';
import { ManagersController } from './managers.controller';
import { ManagersService } from '../../../service/Company/Managers/managers.service';

describe('ManagersController', () => {
  let controller: ManagersController;

  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ManagersController],
      providers: [
        {
          provide: ManagersService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<ManagersController>(ManagersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
