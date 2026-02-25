import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ApiResponse } from 'src/common/response/api-response';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { AttachCustomerDto } from 'src/SuperAdmin/dto/login-user/Jobs/attach-customer.dto';
import { AssignSupervisorsDto } from 'src/SuperAdmin/dto/login-user/Jobs/assign-supervisors.dto';
import { CreateJobDto } from 'src/SuperAdmin/dto/login-user/Jobs/create-job.dto';
import { GetJobsQueryDto } from 'src/SuperAdmin/dto/login-user/Jobs/get-jobs-query.dto';
import { UpdateJobDto } from 'src/SuperAdmin/dto/login-user/Jobs/update-job.dto';
import { Customer } from 'src/SuperAdmin/entity/customer.entity';
import { JobCustomer } from 'src/SuperAdmin/entity/job-customer.entity';
import { Job } from 'src/SuperAdmin/entity/job.entity';
import { JobLog, JobLogActionType } from 'src/SuperAdmin/entity/job-log.entity';
import { JobSupervisor } from 'src/SuperAdmin/entity/job-supervisor.entity';
import { Manager } from 'src/SuperAdmin/entity/manager.entity';
import { Supervisor } from 'src/SuperAdmin/entity/supervisor.entity';

@Injectable()
export class JobsService {
  constructor(
    @InjectRepository(Job)
    private readonly jobRepo: Repository<Job>,

    @InjectRepository(Manager)
    private readonly managerRepo: Repository<Manager>,

    @InjectRepository(Supervisor)
    private readonly supervisorRepo: Repository<Supervisor>,

    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,

    @InjectRepository(JobSupervisor)
    private readonly jobSupervisorRepo: Repository<JobSupervisor>,

    @InjectRepository(JobCustomer)
    private readonly jobCustomerRepo: Repository<JobCustomer>,

    @InjectRepository(JobLog)
    private readonly jobLogRepo: Repository<JobLog>,

    private readonly dataSource: DataSource,
  ) {}

  private getCompanyId(jwtUser: JwtUser): number {
    if (!jwtUser.comp_id) throw new ForbiddenException('Cannot resolve company for this user');
    return jwtUser.comp_id;
  }

  private checkAccess(jwtUser: JwtUser): void {
    if (![2, 3].includes(jwtUser.role)) {
      throw new ForbiddenException('Only Company Admins and Managers can manage jobs');
    }
  }

  private checkJobEditable(job: Job): void {
    if (job.job_status === 'Archived') {
      throw new ConflictException('Archived jobs are read-only');
    }
  }

  private async getJobOrThrow(id: number, compId: number): Promise<Job> {
    const job = await this.jobRepo.findOne({ where: { id, comp_id: compId } });
    if (!job) throw new NotFoundException(`Job with id ${id} not found`);
    return job;
  }

  private async generateNextJobNumber(compId: number): Promise<string> {
    const prefix = `JOB-${compId}-`;
    const latest = await this.jobRepo
      .createQueryBuilder('job')
      .where('job.comp_id = :compId', { compId })
      .andWhere('job.job_num LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('job.id', 'DESC')
      .getOne();

    let nextNumber = 1;
    if (latest?.job_num?.startsWith(prefix)) {
      const suffix = parseInt(latest.job_num.slice(prefix.length), 10);
      if (!isNaN(suffix)) nextNumber = suffix + 1;
    }

    while (true) {
      const candidate = `${prefix}${String(nextNumber).padStart(5, '0')}`;
      const exists = await this.jobRepo.findOne({ where: { job_num: candidate } });
      if (!exists) return candidate;
      nextNumber += 1;
    }
  }

  private async writeLog(jobId: number, userId: number, type: JobLogActionType, comments?: string) {
    await this.jobLogRepo.save(
      this.jobLogRepo.create({
        job_id: jobId,
        user_id: userId,
        action_type: type,
        comments: comments ?? null,
      }),
    );
  }

  private async ensureManagerInCompany(managerId: number, compId: number): Promise<void> {
    const manager = await this.managerRepo.findOne({ where: { id: managerId, comp_id: compId } });
    if (!manager) throw new NotFoundException(`Manager with id ${managerId} not found in your company`);
  }

  private buildCustomerSnapshotPayload(
    jobId: number,
    customer: Pick<Customer, 'id' | 'business_name' | 'name' | 'email' | 'phone' | 'site_name' | 'site_phone' | 'site_email' | 'site_address' | 'site_same'>,
    overrides: {
      site_id_same?: boolean;
      site_name?: string;
      site_phone?: string;
      site_email?: string;
      site_address?: string;
    },
    userId: number,
  ): Partial<JobCustomer> {
    const siteSame = overrides.site_id_same ?? customer.site_same;
    const siteName = siteSame ? customer.name : (overrides.site_name ?? customer.site_name ?? null);
    const sitePhone = siteSame ? customer.phone : (overrides.site_phone ?? customer.site_phone ?? null);
    const siteEmail = siteSame ? customer.email : (overrides.site_email ?? customer.site_email ?? null);
    const siteAddress = overrides.site_address ?? customer.site_address;

    return {
      job_id: jobId,
      cust_id: customer.id,
      business_name: customer.business_name,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      site_same: siteSame,
      site_name: siteName,
      site_email: siteEmail,
      site_phone: sitePhone,
      site_address: siteAddress,
      created_by: userId,
      updated_by: null,
    };
  }

  async create(dto: CreateJobDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    await this.ensureManagerInCompany(dto.manager_id, compId);

    const customer = await this.customerRepo.findOne({
      where: { id: dto.customer_id, comp_id: compId },
    });
    if (!customer) {
      throw new NotFoundException(`Customer with id ${dto.customer_id} not found`);
    }

    if (dto.site_id_same === false && !dto.site_name) {
      throw new BadRequestException('Site contact name is required');
    }

    const jobNum = await this.generateNextJobNumber(compId);
    let created!: Job;

    await this.dataSource.transaction(async (manager) => {
      created = await manager.save(
        Job,
        manager.create(Job, {
          comp_id: compId,
          job_num: jobNum,
          aroflo_no: dto.aroflo_no ?? null,
          aroflow_url: dto.aroflow_url ?? null,
          category: dto.category,
          type: dto.type,
          job_status: 'Open',
          manager_id: dto.manager_id,
          scope: dto.scope ?? null,
          overtime: dto.overtime,
          status: true,
          est_boq: dto.est_boq ?? true,
          site_id_same: dto.site_id_same ?? true,
          start_date: new Date(dto.start_date),
          end_date: new Date(dto.end_date),
        }),
      );

      const snapshotPayload = this.buildCustomerSnapshotPayload(
        created.id,
        customer,
        {
          site_id_same: dto.site_id_same,
          site_name: dto.site_name,
          site_phone: dto.site_phone,
          site_email: dto.site_email,
          site_address: dto.site_address,
        },
        jwtUser.userId,
      );

      await manager.save(JobCustomer, manager.create(JobCustomer, snapshotPayload));
    });

    await this.writeLog(created.id, jwtUser.userId, JobLogActionType.JOB_CREATED, 'Job created');

    return ApiResponse.created(created, 'Job created successfully');
  }

  async findAll(query: GetJobsQueryDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);
    const { page, limit, search, job_status, tab, sort_by, sort_order } = query;

    const qb = this.jobRepo
      .createQueryBuilder('job')
      .leftJoin(JobCustomer, 'jobCustomer', 'jobCustomer.job_id = job.id')
      .leftJoin(Manager, 'manager', 'manager.id = job.manager_id')
      .where('job.comp_id = :compId', { compId })
      .andWhere('job.deleted_at IS NULL')
      .select([
        'job.id AS id',
        'job.job_num AS job_num',
        'job.aroflo_no AS aroflo_no',
        'job.category AS category',
        'job.type AS type',
        'job.job_status AS job_status',
        'job.created_at AS created_at',
        'job.updated_at AS updated_at',
        'job.est_boq AS est_boq',
        'job.site_id_same AS site_id_same',
        'job.start_date AS start_date',
        'job.end_date AS end_date',
        'jobCustomer.business_name AS business_name',
        'jobCustomer.name AS customer_name',
        'CONCAT(manager.first_name, " ", manager.last_name) AS project_manager',
      ]);

    if (search) {
      qb.andWhere(
        '(job.job_num LIKE :search OR job.aroflo_no LIKE :search OR jobCustomer.name LIKE :search OR jobCustomer.business_name LIKE :search)',
        {
          search: `%${search}%`,
        },
      );
    }

    if (tab && tab !== 'all') {
      const mapped = {
        open: 'Open',
        completed: 'Completed',
        rejected: 'Rejected',
      } as const;
      qb.andWhere('job.job_status = :tabStatus', { tabStatus: mapped[tab] });
    }

    if (job_status) {
      qb.andWhere('job.job_status = :job_status', { job_status });
    }

    const sortMap = {
      job_num: 'job.job_num',
      created_at: 'job.created_at',
      customer_name: 'jobCustomer.name',
      project_manager: 'manager.first_name',
      job_status: 'job.job_status',
    } as const;

    const orderBy = sortMap[sort_by ?? 'created_at'];
    qb.orderBy(orderBy, sort_order ?? 'DESC');

    const mapRawRows = (rows: Array<Record<string, any>>) =>
      rows.map((row) => ({
        id: Number(row.id),
        job_num: row.job_num,
        aroflo_no: row.aroflo_no,
        customer_name: row.customer_name,
        business_name: row.business_name,
        category: row.category,
        type: row.type,
        job_status: row.job_status,
        project_manager: row.project_manager?.trim() || null,
        created_at: row.created_at,
        updated_at: row.updated_at,
        est_boq: !!row.est_boq,
        site_id_same: !!row.site_id_same,
        start_date: row.start_date,
        end_date: row.end_date,
      }));

    if (page && limit) {
      const total = await qb.clone().select('job.id').getCount();
      const rows = await qb.offset((page - 1) * limit).limit(limit).getRawMany();
      return ApiResponse.paginated(mapRawRows(rows), total, page, limit, 'Jobs fetched successfully');
    }

    const rows = await qb.getRawMany();
    return ApiResponse.success(mapRawRows(rows), 'Jobs fetched successfully');
  }

  async findOne(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const job = await this.getJobOrThrow(id, compId);

    const supervisors = await this.jobSupervisorRepo.find({ where: { job_id: id } });
    const customer = await this.jobCustomerRepo.findOne({ where: { job_id: id } });
    const sors = await this.dataSource.query(
      'SELECT id, quote_date, created_at FROM sor WHERE job_id = ? AND deleted_at IS NULL ORDER BY id DESC',
      [id],
    );

    return ApiResponse.success(
      {
        ...job,
        supervisor_ids: supervisors.map((s) => s.supervisor_id),
        customer,
        linked_records: {
          sors,
          boqs: [],
          dockets: [],
          wtc: null,
        },
      },
      'Job fetched successfully',
    );
  }

  async update(id: number, dto: UpdateJobDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const job = await this.getJobOrThrow(id, compId);
    this.checkJobEditable(job);

    if (dto.manager_id && dto.manager_id !== job.manager_id) {
      await this.ensureManagerInCompany(dto.manager_id, compId);
    }

    if (
      dto.customer_id !== undefined ||
      dto.site_id_same !== undefined ||
      dto.site_name !== undefined ||
      dto.site_phone !== undefined ||
      dto.site_email !== undefined ||
      dto.site_address !== undefined
    ) {
      const existingSnapshot = await this.jobCustomerRepo.findOne({ where: { job_id: id } });

      let sourceCustomer: Pick<
        Customer,
        | 'id'
        | 'business_name'
        | 'name'
        | 'email'
        | 'phone'
        | 'site_name'
        | 'site_phone'
        | 'site_email'
        | 'site_address'
        | 'site_same'
      >;

      if (dto.customer_id !== undefined) {
        const customer = await this.customerRepo.findOne({
          where: { id: dto.customer_id, comp_id: compId },
        });
        if (!customer) throw new NotFoundException(`Customer with id ${dto.customer_id} not found`);
        sourceCustomer = customer;
      } else if (existingSnapshot) {
        sourceCustomer = {
          id: existingSnapshot.cust_id,
          business_name: existingSnapshot.business_name,
          name: existingSnapshot.name,
          email: existingSnapshot.email,
          phone: existingSnapshot.phone,
          site_name: existingSnapshot.site_name,
          site_phone: existingSnapshot.site_phone,
          site_email: existingSnapshot.site_email,
          site_address: existingSnapshot.site_address,
          site_same: existingSnapshot.site_same,
        };
      } else {
        throw new BadRequestException('Cannot update site/customer details without a linked customer');
      }

      const payload = this.buildCustomerSnapshotPayload(
        id,
        sourceCustomer,
        {
          site_id_same: dto.site_id_same,
          site_name: dto.site_name,
          site_phone: dto.site_phone,
          site_email: dto.site_email,
          site_address: dto.site_address,
        },
        jwtUser.userId,
      );

      if (existingSnapshot) {
        await this.jobCustomerRepo.save({
          ...existingSnapshot,
          ...payload,
          updated_by: jwtUser.userId,
        });
      } else {
        await this.jobCustomerRepo.save(this.jobCustomerRepo.create(payload));
      }
    }

    Object.assign(job, {
      aroflo_no: dto.aroflo_no ?? job.aroflo_no,
      aroflow_url: dto.aroflow_url ?? job.aroflow_url,
      category: dto.category ?? job.category,
      type: dto.type ?? job.type,
      manager_id: dto.manager_id ?? job.manager_id,
      scope: dto.scope ?? job.scope,
      overtime: dto.overtime ?? job.overtime,
      est_boq: dto.est_boq ?? job.est_boq,
      site_id_same: dto.site_id_same ?? job.site_id_same,
      start_date: dto.start_date ? new Date(dto.start_date) : job.start_date,
      end_date: dto.end_date ? new Date(dto.end_date) : job.end_date,
    });

    const updated = await this.jobRepo.save(job);
    await this.writeLog(id, jwtUser.userId, JobLogActionType.JOB_UPDATED, 'Job updated');

    return ApiResponse.success(updated, 'Job updated successfully');
  }

  async remove(id: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);
    const job = await this.getJobOrThrow(id, compId);

    if (job.job_status === 'Archived') {
      throw new ConflictException('Job is already archived');
    }

    job.job_status = 'Archived';
    job.status = false;
    await this.jobRepo.save(job);
    await this.writeLog(id, jwtUser.userId, JobLogActionType.JOB_ARCHIVED, 'Job archived');
    return ApiResponse.ok(`Job "${job.job_num}" archived successfully`);
  }

  async assignSupervisors(jobId: number, dto: AssignSupervisorsDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const job = await this.getJobOrThrow(jobId, compId);
    this.checkJobEditable(job);

    const supervisors = await this.supervisorRepo
      .createQueryBuilder('supervisor')
      .where('supervisor.comp_id = :compId', { compId })
      .andWhere('supervisor.id IN (:...ids)', { ids: dto.supervisor_ids })
      .getMany();

    if (supervisors.length !== dto.supervisor_ids.length) {
      throw new NotFoundException('One or more supervisors are invalid for this company');
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(JobSupervisor, { job_id: jobId });
      await manager.save(
        JobSupervisor,
        dto.supervisor_ids.map((supervisorId) => ({
          job_id: jobId,
          supervisor_id: supervisorId,
        })),
      );
    });

    await this.writeLog(jobId, jwtUser.userId, JobLogActionType.SUPERVISOR_ASSIGNED, 'Supervisors assigned');
    return ApiResponse.ok('Supervisors assigned successfully');
  }

  async attachCustomer(jobId: number, dto: AttachCustomerDto, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    const job = await this.getJobOrThrow(jobId, compId);
    this.checkJobEditable(job);

    const customer = await this.customerRepo.findOne({
      where: { id: dto.customer_id, comp_id: compId },
    });
    if (!customer) throw new NotFoundException(`Customer with id ${dto.customer_id} not found`);

    const payload = this.buildCustomerSnapshotPayload(
      jobId,
      customer,
      {
        site_id_same: customer.site_same,
        site_name: customer.site_name ?? undefined,
        site_phone: customer.site_phone ?? undefined,
        site_email: customer.site_email ?? undefined,
        site_address: customer.site_address,
      },
      jwtUser.userId,
    );

    const existing = await this.jobCustomerRepo.findOne({ where: { job_id: jobId } });
    const saved = existing
      ? await this.jobCustomerRepo.save({ ...existing, ...payload, updated_by: jwtUser.userId })
      : await this.jobCustomerRepo.save(this.jobCustomerRepo.create(payload));

    return ApiResponse.success(saved, 'Customer attached to job successfully');
  }

  async getLogs(jobId: number, jwtUser: JwtUser) {
    this.checkAccess(jwtUser);
    const compId = this.getCompanyId(jwtUser);

    await this.getJobOrThrow(jobId, compId);

    const logs = await this.jobLogRepo.find({
      where: { job_id: jobId },
      order: { id: 'DESC' },
    });

    return ApiResponse.success(logs, 'Job logs fetched successfully');
  }
}
