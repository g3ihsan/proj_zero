import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryController } from 'src/SuperAdmin/controller/Company/Inventory/inventory.controller';
import { InventoryService } from 'src/SuperAdmin/service/Company/Inventory/inventory.service';
import { InventoryImportService } from 'src/SuperAdmin/service/Company/Inventory/inventory-import.service';  // ADD THIS
import { InventoryItem } from 'src/SuperAdmin/entity/inventory-item.entity';
import { CategoryModule } from '../Category/category.module';
import { InventoryLog } from 'src/SuperAdmin/entity/inventory-log.entity';
import { InventoryDeleted } from 'src/SuperAdmin/entity/inventory-deleted.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([InventoryItem, InventoryLog, InventoryDeleted]),
    CategoryModule,
  ],
  controllers: [InventoryController],
  providers: [
    InventoryService,
    InventoryImportService,
  ],
  exports: [InventoryService],
})
export class InventoryModule {}