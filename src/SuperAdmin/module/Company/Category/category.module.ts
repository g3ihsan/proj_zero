import { Module } from '@nestjs/common';
// import { CategoryController } from '../../controller/Company/Category/category.controller';
// import { CategoryService } from '../../service/Company/Category/category.service';
import { CategoryController } from 'src/SuperAdmin/controller/Company/Category/category.controller';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';

/**
 * CategoryModule
 *
 * Uses DataSource (raw queries) for per-company dynamic table pattern.
 * No TypeOrmModule.forFeature() needed — DataSource is global via DatabaseModule.
 *
 * exports: [CategoryService] so InventoryModule can inject it
 * for validating category names on create/update inventory.
 *
 * Register in AppModule:
 *   imports: [..., CategoryModule, InventoryModule]
 */
@Module({
  controllers: [CategoryController],
  providers: [CategoryService],
  exports: [CategoryService],
})
export class CategoryModule {}