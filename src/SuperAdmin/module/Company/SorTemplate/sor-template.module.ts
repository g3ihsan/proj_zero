import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SorTemplateController } from 'src/SuperAdmin/controller/Company/SorTemplate/sor-template.controller';
import { SorTemplateSectionRowItem } from 'src/SuperAdmin/entity/sor-template-section-row-item.entity';
import { SorTemplateSectionRow } from 'src/SuperAdmin/entity/sor-template-section-row.entity';
import { SorTemplateSection } from 'src/SuperAdmin/entity/sor-template-section.entity';
import { SorTemplate } from 'src/SuperAdmin/entity/sor-template.entity';
import { Unit } from 'src/SuperAdmin/entity/unit.entity';
import { SorTemplateService } from 'src/SuperAdmin/service/Company/SorTemplate/sor-template.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SorTemplate,
      SorTemplateSection,
      SorTemplateSectionRow,
      SorTemplateSectionRowItem,
      Unit,
    ]),
  ],
  controllers: [SorTemplateController],
  providers: [SorTemplateService],
  exports: [SorTemplateService],
})
export class SorTemplateModule {}
