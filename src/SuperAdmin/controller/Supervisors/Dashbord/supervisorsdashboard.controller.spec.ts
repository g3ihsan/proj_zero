import { Test, TestingModule } from '@nestjs/testing';
import { SupervisorsdashboardController } from './supervisorsdashboard.controller';

describe('SupervisorsdashboardController', () => {
  let controller: SupervisorsdashboardController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SupervisorsdashboardController],
    }).compile();

    controller = module.get<SupervisorsdashboardController>(
      SupervisorsdashboardController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
