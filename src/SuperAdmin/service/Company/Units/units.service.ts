import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiResponse } from 'src/common/response/api-response';
import { Unit } from 'src/SuperAdmin/entity/unit.entity';
import { CreateUnitDto } from 'src/SuperAdmin/dto/login-user/Units/create-unit.dto';
import { UpdateUnitDto } from 'src/SuperAdmin/dto/login-user/Units/update-unit.dto';
import { GetUnitsQueryDto } from 'src/SuperAdmin/dto/login-user/Units/get-units-query.dto';

@Injectable()
export class UnitsService {
  constructor(
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
  ) {}

  async create(dto: CreateUnitDto) {
    const existing = await this.unitRepo
      .createQueryBuilder('unit')
      .where('LOWER(unit.name) = LOWER(:name)', { name: dto.name })
      .getOne();

    if (existing) {
      throw new ConflictException(`Unit \"${dto.name}\" already exists`);
    }

    const created = await this.unitRepo.save(this.unitRepo.create(dto));
    return ApiResponse.created(created, 'Unit created successfully');
  }

  async findAll(query: GetUnitsQueryDto) {
    const { page, limit, search, status } = query;
    const qb = this.unitRepo.createQueryBuilder('unit');

    if (search) {
      qb.andWhere('unit.name LIKE :search', { search: `%${search}%` });
    }
    if (status !== undefined) {
      qb.andWhere('unit.status = :status', { status });
    }

    qb.orderBy('unit.name', 'ASC');

    if (page && limit) {
      const [items, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
      return ApiResponse.paginated(items, total, page, limit, 'Units fetched successfully');
    }

    const items = await qb.getMany();
    return ApiResponse.success(items, 'Units fetched successfully');
  }

  async findOne(id: number) {
    const unit = await this.unitRepo.findOne({ where: { id } });
    if (!unit) throw new NotFoundException(`Unit with id ${id} not found`);
    return ApiResponse.success(unit, 'Unit fetched successfully');
  }

  async update(id: number, dto: UpdateUnitDto) {
    const unit = (await this.findOne(id)).data as Unit;

    if (dto.name && dto.name.toLowerCase() !== unit.name.toLowerCase()) {
      const duplicate = await this.unitRepo
        .createQueryBuilder('unit')
        .where('LOWER(unit.name) = LOWER(:name)', { name: dto.name })
        .andWhere('unit.id != :id', { id })
        .getOne();
      if (duplicate) {
        throw new ConflictException(`Unit \"${dto.name}\" already exists`);
      }
    }

    Object.assign(unit, dto);
    const updated = await this.unitRepo.save(unit);
    return ApiResponse.success(updated, 'Unit updated successfully');
  }

  async remove(id: number) {
    const unit = (await this.findOne(id)).data as Unit;
    await this.unitRepo.remove(unit);
    return ApiResponse.ok(`Unit \"${unit.name}\" deleted successfully`);
  }
}
