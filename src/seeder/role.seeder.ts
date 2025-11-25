import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../SuperAdmin/entity/role.entity';
import { RoleEnum } from '../SuperAdmin/eum/role.enum';

@Injectable()
export class RoleSeeder implements OnModuleInit {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
  ) {}

  async onModuleInit() {
    await this.seed();
  }

  async seed() {
    const roles = Object.values(RoleEnum); // ['user','Company Admin','superadmin','supervisor']

    for (const roleName of roles) {
      const exists = await this.roleRepo.findOne({
        where: { name: roleName },
      });

      if (!exists) {
        await this.roleRepo.save({
          name: roleName,
        });
      }
    }
  }
}
