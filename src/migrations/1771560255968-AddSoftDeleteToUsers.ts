import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSoftDeleteToUsers1771560255968 implements MigrationInterface {

  name = 'AddSoftDeleteToUsers1771560255968';

public async up(queryRunner: QueryRunner): Promise<void> {
  await queryRunner.query(`ALTER TABLE \`user\` ADD \`deleted_at\` datetime(6) NULL`);
  await queryRunner.query(`ALTER TABLE \`user_profile\` ADD \`deleted_at\` datetime(6) NULL`);
  await queryRunner.query(`ALTER TABLE \`managers\` ADD \`deleted_at\` datetime(6) NULL`);
  await queryRunner.query(`ALTER TABLE \`supervisors\` ADD \`deleted_at\` datetime(6) NULL`);
}

public async down(queryRunner: QueryRunner): Promise<void> {
  await queryRunner.query(`ALTER TABLE \`supervisors\` DROP COLUMN \`deleted_at\``);
  await queryRunner.query(`ALTER TABLE \`managers\` DROP COLUMN \`deleted_at\``);
  await queryRunner.query(`ALTER TABLE \`user_profile\` DROP COLUMN \`deleted_at\``);
  await queryRunner.query(`ALTER TABLE \`user\` DROP COLUMN \`deleted_at\``);
}
}
