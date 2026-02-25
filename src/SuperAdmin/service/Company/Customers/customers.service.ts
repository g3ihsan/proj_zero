import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { ApiResponse } from 'src/common/response/api-response';
import { Customer } from 'src/SuperAdmin/entity/customer.entity';
import { CreateCustomerDto } from 'src/SuperAdmin/dto/login-user/Customers/create-customer.dto';
import { UpdateCustomerDto } from 'src/SuperAdmin/dto/login-user/Customers/update-customer.dto';
import { GetCustomersQueryDto } from 'src/SuperAdmin/dto/login-user/Customers/get-customers-query.dto';
import { GetJobsQueryDto } from 'src/SuperAdmin/dto/login-user/Jobs/get-jobs-query.dto';
import { JobCustomer } from 'src/SuperAdmin/entity/job-customer.entity';
import { Job } from 'src/SuperAdmin/entity/job.entity';
import { Manager } from 'src/SuperAdmin/entity/manager.entity';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,

    @InjectRepository(JobCustomer)
    private readonly jobCustomerRepo: Repository<JobCustomer>,

    @InjectRepository(Job)
    private readonly jobRepo: Repository<Job>,
  ) {}

  private getCompanyId(jwtUser: JwtUser): number {
    if (!jwtUser.comp_id) throw new ForbiddenException('Cannot resolve company for this user');
    return jwtUser.comp_id;
  }

  private checkAccess(jwtUser: JwtUser): void {
    if (![1,2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException('Only Company Admins and Managers can manage customers');
    }
  }

  async create(dto: CreateCustomerDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const existing = await this.customerRepo.findOne({
      where: { comp_id: compId, business_name: dto.business_name },
    });

    if (existing) {
      throw new ConflictException(`Customer business \"${dto.business_name}\" already exists`);
    }

    const created = await this.customerRepo.save(
      this.customerRepo.create({
        ...dto,
        comp_id: compId,
        created_by: jwtUser.userId,
        updated_by: null,
      }),
    );

    return ApiResponse.created(created, 'Customer created successfully');
  }

  async findAll(query: GetCustomersQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);
    const { page, limit, search, status, sort_by, sort_order } = query;

    const qb = this.customerRepo
      .createQueryBuilder('customer')
      .where('customer.comp_id = :compId', { compId });

    if (search) {
      qb.andWhere(
        '(customer.business_name LIKE :search OR customer.name LIKE :search OR customer.email LIKE :search OR customer.phone LIKE :search OR customer.site_address LIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (status !== undefined) {
      qb.andWhere('customer.status = :status', { status });
    }

    const sortMap = {
      business_name: 'customer.business_name',
      name: 'customer.name',
      email: 'customer.email',
      phone: 'customer.phone',
      created_at: 'customer.created_at',
    } as const;
    qb.orderBy(sortMap[sort_by ?? 'created_at'], sort_order ?? 'DESC');

    if (page && limit) {
      const [items, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
      return ApiResponse.paginated(items, total, page, limit, 'Customers fetched successfully');
    }

    const items = await qb.getMany();
    return ApiResponse.success(items, 'Customers fetched successfully');
  }

  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const customer = await this.customerRepo.findOne({ where: { id, comp_id: compId } });
    if (!customer) throw new NotFoundException(`Customer with id ${id} not found`);

    return ApiResponse.success(customer, 'Customer fetched successfully');
  }

  async update(id: number, dto: UpdateCustomerDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const customer = (await this.findOne(id, jwtUser)).data as Customer;

    if (dto.business_name && dto.business_name !== customer.business_name) {
      const duplicate = await this.customerRepo.findOne({
        where: { comp_id: compId, business_name: dto.business_name },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException(`Customer business \"${dto.business_name}\" already exists`);
      }
    }

    Object.assign(customer, dto, { updated_by: jwtUser.userId });
    const updated = await this.customerRepo.save(customer);
    return ApiResponse.success(updated, 'Customer updated successfully');
  }

  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const customer = (await this.findOne(id, jwtUser)).data as Customer;
    await this.customerRepo.softRemove(customer);
    return ApiResponse.ok(`Customer \"${customer.business_name}\" deleted successfully`);
  }

  async findJobs(id: number, query: GetJobsQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);
    await this.findOne(id, jwtUser);

    const { page, limit, search, job_status, tab, sort_by, sort_order } = query;

    const qb = this.jobRepo
      .createQueryBuilder('job')
      .innerJoin(JobCustomer, 'jobCustomer', 'jobCustomer.job_id = job.id')
      .leftJoin(Manager, 'manager', 'manager.id = job.manager_id')
      .where('job.comp_id = :compId', { compId })
      .andWhere('jobCustomer.cust_id = :customerId', { customerId: id })
      .andWhere('job.deleted_at IS NULL')
      .select([
        'job.id AS id',
        'job.job_num AS job_num',
        'job.aroflo_no AS aroflo_no',
        'job.category AS category',
        'job.type AS type',
        'job.job_status AS job_status',
        'job.created_at AS created_at',
        'CONCAT(manager.first_name, " ", manager.last_name) AS project_manager',
      ]);

    if (search) {
      qb.andWhere('(job.job_num LIKE :search OR jobCustomer.name LIKE :search OR jobCustomer.business_name LIKE :search)', {
        search: `%${search}%`,
      });
    }

    if (job_status) {
      qb.andWhere('job.job_status = :jobStatus', { jobStatus: job_status });
    }

    if (tab && tab !== 'all') {
      const mapped = {
        open: 'Open',
        completed: 'Completed',
        rejected: 'Rejected',
      } as const;
      qb.andWhere('job.job_status = :tabStatus', { tabStatus: mapped[tab] });
    }

    const sortMap = {
      job_num: 'job.job_num',
      created_at: 'job.created_at',
      customer_name: 'jobCustomer.name',
      project_manager: 'manager.first_name',
      job_status: 'job.job_status',
    } as const;
    qb.orderBy(sortMap[sort_by ?? 'created_at'], sort_order ?? 'DESC');

    const mapRows = (rows: Array<Record<string, any>>) =>
      rows.map((row) => ({
        id: Number(row.id),
        job_num: row.job_num,
        aroflo_no: row.aroflo_no,
        category: row.category,
        type: row.type,
        job_status: row.job_status,
        project_manager: row.project_manager?.trim() || null,
        created_at: row.created_at,
      }));

    if (page && limit) {
      const total = await qb.clone().select('job.id').getCount();
      const rows = await qb.offset((page - 1) * limit).limit(limit).getRawMany();
      return ApiResponse.paginated(mapRows(rows), total, page, limit, 'Customer jobs fetched successfully');
    }

    const rows = await qb.getRawMany();
    return ApiResponse.success(mapRows(rows), 'Customer jobs fetched successfully');
  }
}
