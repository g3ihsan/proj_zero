import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiResponse } from 'src/common/response/api-response';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { CreateSorTemplateRowItemDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template-row-item.dto';
import { CreateSorTemplateSectionRowDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template-section-row.dto';
import { CreateSorTemplateSectionDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template-section.dto';
import { CreateSorTemplateDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template.dto';
import { UpdateSorTemplateDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/update-sor-template.dto';
import { SorTemplateSectionRowItem } from 'src/SuperAdmin/entity/sor-template-section-row-item.entity';
import { SorTemplateSectionRow } from 'src/SuperAdmin/entity/sor-template-section-row.entity';
import { SorTemplateSection } from 'src/SuperAdmin/entity/sor-template-section.entity';
import { SorTemplate } from 'src/SuperAdmin/entity/sor-template.entity';
import { Unit } from 'src/SuperAdmin/entity/unit.entity';

@Injectable()
export class SorTemplateService {
  constructor(
    @InjectRepository(SorTemplate)
    private readonly templateRepo: Repository<SorTemplate>,

    @InjectRepository(SorTemplateSection)
    private readonly sectionRepo: Repository<SorTemplateSection>,

    @InjectRepository(SorTemplateSectionRow)
    private readonly rowRepo: Repository<SorTemplateSectionRow>,

    @InjectRepository(SorTemplateSectionRowItem)
    private readonly rowItemRepo: Repository<SorTemplateSectionRowItem>,

    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
  ) {}

  private getCompanyId(jwtUser: JwtUser): number {
    if (!jwtUser.comp_id) throw new ForbiddenException('Cannot resolve company for this user');
    return jwtUser.comp_id;
  }

  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException('Only Company Admins and Managers can manage SOR templates');
    }
  }

  async create(dto: CreateSorTemplateDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const created = await this.templateRepo.save(
      this.templateRepo.create({
        ...dto,
        comp_id: compId,
        created_by: jwtUser.userId,
      }),
    );

    return ApiResponse.created(created, 'SOR template created successfully');
  }

  async findAll(jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const templates = await this.templateRepo.find({
      where: { comp_id: compId },
      order: { id: 'DESC' },
    });

    return ApiResponse.success(templates, 'SOR templates fetched successfully');
  }

  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const template = await this.templateRepo.findOne({ where: { id, comp_id: compId } });
    if (!template) throw new NotFoundException(`SOR template with id ${id} not found`);

    const sections = await this.sectionRepo.find({ where: { template_id: id } });
    const sectionIds = sections.map((s) => s.id);

    const rows = sectionIds.length
      ? await this.rowRepo.createQueryBuilder('row').where('row.section_id IN (:...ids)', { ids: sectionIds }).getMany()
      : [];

    const rowIds = rows.map((r) => r.id);
    const rowItems = rowIds.length
      ? await this.rowItemRepo
          .createQueryBuilder('item')
          .where('item.row_id IN (:...ids)', { ids: rowIds })
          .getMany()
      : [];

    return ApiResponse.success({ template, sections, rows, rowItems }, 'SOR template details fetched successfully');
  }

  async update(id: number, dto: UpdateSorTemplateDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const data = (await this.findOne(id, jwtUser)).data as { template: SorTemplate };

    Object.assign(data.template, dto);
    const updated = await this.templateRepo.save(data.template);

    return ApiResponse.success(updated, 'SOR template updated successfully');
  }

  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const data = (await this.findOne(id, jwtUser)).data as { template: SorTemplate };
    await this.templateRepo.softRemove(data.template);
    return ApiResponse.ok(`SOR template with id ${id} deleted successfully`);
  }

  async addSection(dto: CreateSorTemplateSectionDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    await this.findOne(dto.template_id, jwtUser);

    const created = await this.sectionRepo.save(this.sectionRepo.create(dto));
    return ApiResponse.created(created, 'SOR template section created successfully');
  }

  async addRow(dto: CreateSorTemplateSectionRowDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);

    const section = await this.sectionRepo.findOne({ where: { id: dto.section_id } });
    if (!section) throw new NotFoundException(`Template section with id ${dto.section_id} not found`);

    await this.findOne(section.template_id, jwtUser);

    const created = await this.rowRepo.save(this.rowRepo.create(dto));
    return ApiResponse.created(created, 'SOR template section row created successfully');
  }

  async addRowItem(dto: CreateSorTemplateRowItemDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);

    const row = await this.rowRepo.findOne({ where: { id: dto.row_id } });
    if (!row) throw new NotFoundException(`Template section row with id ${dto.row_id} not found`);

    const section = await this.sectionRepo.findOne({ where: { id: row.section_id } });
    if (!section) throw new NotFoundException(`Template section with id ${row.section_id} not found`);

    await this.findOne(section.template_id, jwtUser);

    const unit = await this.unitRepo.findOne({ where: { id: dto.unit_id } });
    if (!unit) throw new NotFoundException(`Unit with id ${dto.unit_id} not found`);

    const created = await this.rowItemRepo.save(this.rowItemRepo.create(dto));
    return ApiResponse.created(created, 'SOR template row item created successfully');
  }
}
