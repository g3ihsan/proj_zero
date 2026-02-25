import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiResponse } from 'src/common/response/api-response';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { CreateSorItemDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor-item.dto';
import { CreateSorSectionDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor-section.dto';
import { CreateSorSubsectionDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor-subsection.dto';
import { CreateSorDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor.dto';
import { GetSorQueryDto } from 'src/SuperAdmin/dto/login-user/Sor/get-sor-query.dto';
import { UpdateSorDto } from 'src/SuperAdmin/dto/login-user/Sor/update-sor.dto';
import { Job } from 'src/SuperAdmin/entity/job.entity';
import { SorItem } from 'src/SuperAdmin/entity/sor-item.entity';
import { SorSection } from 'src/SuperAdmin/entity/sor-section.entity';
import { SorSubsection } from 'src/SuperAdmin/entity/sor-subsection.entity';
import { Sor } from 'src/SuperAdmin/entity/sor.entity';
import { Unit } from 'src/SuperAdmin/entity/unit.entity';

@Injectable()
export class SorService {
  constructor(
    @InjectRepository(Sor)
    private readonly sorRepo: Repository<Sor>,

    @InjectRepository(SorSection)
    private readonly sorSectionRepo: Repository<SorSection>,

    @InjectRepository(SorSubsection)
    private readonly sorSubsectionRepo: Repository<SorSubsection>,

    @InjectRepository(SorItem)
    private readonly sorItemRepo: Repository<SorItem>,

    @InjectRepository(Job)
    private readonly jobRepo: Repository<Job>,

    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
  ) {}

  private getCompanyId(jwtUser: JwtUser): number {
    if (!jwtUser.comp_id) throw new ForbiddenException('Cannot resolve company for this user');
    return jwtUser.comp_id;
  }

  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException('Only Company Admins and Managers can manage SOR');
    }
  }

  private async ensureJobInCompany(jobId: number, compId: number): Promise<Job> {
    const job = await this.jobRepo.findOne({ where: { id: jobId, comp_id: compId } });
    if (!job) throw new NotFoundException(`Job with id ${jobId} not found`);
    return job;
  }

  private ensureJobAllowsNewSor(job: Job): void {
    if (job.job_status === 'Archived') {
      throw new ConflictException('Archived jobs cannot create new SOR data');
    }
  }

  async create(dto: CreateSorDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);
    const job = await this.ensureJobInCompany(dto.job_id, compId);
    this.ensureJobAllowsNewSor(job);

    const created = await this.sorRepo.save(this.sorRepo.create(dto));
    return ApiResponse.created(created, 'SOR created successfully');
  }

  async findAll(query: GetSorQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);
    const { page, limit, job_id } = query;

    const qb = this.sorRepo
      .createQueryBuilder('sor')
      .innerJoin(Job, 'job', 'job.id = sor.job_id AND job.comp_id = :compId', { compId });

    if (job_id) {
      qb.andWhere('sor.job_id = :jobId', { jobId: job_id });
    }

    qb.orderBy('sor.id', 'DESC');

    if (page && limit) {
      const [items, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
      return ApiResponse.paginated(items, total, page, limit, 'SOR records fetched successfully');
    }

    const items = await qb.getMany();
    return ApiResponse.success(items, 'SOR records fetched successfully');
  }

  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const sor = await this.sorRepo.findOne({ where: { id } });
    if (!sor) throw new NotFoundException(`SOR with id ${id} not found`);

    await this.ensureJobInCompany(sor.job_id, compId);

    const sections = await this.sorSectionRepo.find({ where: { sor_id: id } });
    const sectionIds = sections.map((s) => s.id);

    const subsections = sectionIds.length
      ? await this.sorSubsectionRepo
          .createQueryBuilder('subsection')
          .where('subsection.section_id IN (:...ids)', { ids: sectionIds })
          .getMany()
      : [];

    const subsectionIds = subsections.map((s) => s.id);
    const items = subsectionIds.length
      ? await this.sorItemRepo
          .createQueryBuilder('item')
          .where('item.subsec_id IN (:...ids)', { ids: subsectionIds })
          .getMany()
      : [];

    return ApiResponse.success({ sor, sections, subsections, items }, 'SOR details fetched successfully');
  }

  async update(id: number, dto: UpdateSorDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const sor = (await this.findOne(id, jwtUser)).data as { sor: Sor };
    const target = sor.sor;

    if (dto.job_id && dto.job_id !== target.job_id) {
      await this.ensureJobInCompany(dto.job_id, compId);
    }

    Object.assign(target, dto);
    const updated = await this.sorRepo.save(target);
    return ApiResponse.success(updated, 'SOR updated successfully');
  }

  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const sor = (await this.findOne(id, jwtUser)).data as { sor: Sor };
    await this.sorRepo.softRemove(sor.sor);
    return ApiResponse.ok(`SOR with id ${id} deleted successfully`);
  }

  async addSection(dto: CreateSorSectionDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const data = (await this.findOne(dto.sor_id, jwtUser)).data as { sor: Sor };
    const job = await this.ensureJobInCompany(data.sor.job_id, this.getCompanyId(jwtUser));
    this.ensureJobAllowsNewSor(job);

    const created = await this.sorSectionRepo.save(this.sorSectionRepo.create(dto));
    return ApiResponse.created(created, 'SOR section created successfully');
  }

  async addSubsection(dto: CreateSorSubsectionDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);

    const section = await this.sorSectionRepo.findOne({ where: { id: dto.section_id } });
    if (!section) throw new NotFoundException(`SOR section with id ${dto.section_id} not found`);

    const data = (await this.findOne(section.sor_id, jwtUser)).data as { sor: Sor };
    const job = await this.ensureJobInCompany(data.sor.job_id, this.getCompanyId(jwtUser));
    this.ensureJobAllowsNewSor(job);

    const created = await this.sorSubsectionRepo.save(this.sorSubsectionRepo.create(dto));
    return ApiResponse.created(created, 'SOR subsection created successfully');
  }

  async addItem(dto: CreateSorItemDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);

    const subsection = await this.sorSubsectionRepo.findOne({ where: { id: dto.subsec_id } });
    if (!subsection) throw new NotFoundException(`SOR subsection with id ${dto.subsec_id} not found`);

    const section = await this.sorSectionRepo.findOne({ where: { id: subsection.section_id } });
    if (!section) throw new NotFoundException(`SOR section with id ${subsection.section_id} not found`);

    const data = (await this.findOne(section.sor_id, jwtUser)).data as { sor: Sor };
    const job = await this.ensureJobInCompany(data.sor.job_id, this.getCompanyId(jwtUser));
    this.ensureJobAllowsNewSor(job);

    const unit = await this.unitRepo.findOne({ where: { id: dto.unit_id } });
    if (!unit) throw new NotFoundException(`Unit with id ${dto.unit_id} not found`);

    const created = await this.sorItemRepo.save(this.sorItemRepo.create(dto));
    return ApiResponse.created(created, 'SOR item created successfully');
  }
}
