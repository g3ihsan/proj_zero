import { Module } from '@nestjs/common';
import { InventoryController } from 'src/SuperAdmin/controller/Company/Inventory/inventory.controller';
import { InventoryService } from 'src/SuperAdmin/service/Company/Inventory/inventory.service';
import { CategoryModule } from '../Category/category.module';

/**
 * InventoryModule
 *
 * Wires together InventoryController and InventoryService.
 *
 * Note: InventoryService uses DataSource (raw queries) for the per-company
 * dynamic table pattern — no TypeOrmModule.forFeature() needed.
 * DataSource is provided globally by DatabaseModule.
 *
 * Register in AppModule:
 *   imports: [..., InventoryModule]
 */
@Module({
  imports: [CategoryModule],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService], // export so SOR / BOQ / Docket modules can reuse
})
export class InventoryModule {}