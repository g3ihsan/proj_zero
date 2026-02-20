import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryController } from 'src/SuperAdmin/controller/Company/Category/category.controller';
import { InventoryCategory } from 'src/SuperAdmin/entity/inventory-category.entity';
import { InventoryItem } from 'src/SuperAdmin/entity/inventory-item.entity';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';

@Module({
  imports: [TypeOrmModule.forFeature([InventoryCategory, InventoryItem])],
  controllers: [CategoryController],
  providers: [CategoryService],
  exports: [CategoryService],
})
export class CategoryModule {}
