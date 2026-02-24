import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorRolesTable1771574346884 implements MigrationInterface {

    name = 'RefactorRolesTable1771574346884';

  public async up(queryRunner: QueryRunner): Promise<void> {

    await queryRunner.query(`
      ALTER TABLE \`roles\`
        CHANGE \`createdAt\` \`created_at\`
          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    `);

    await queryRunner.query(`
      ALTER TABLE \`roles\`
        CHANGE \`updatedAt\` \`updated_at\`
          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
          ON UPDATE CURRENT_TIMESTAMP(6)
    `);

    await queryRunner.query(`
      ALTER TABLE \`roles\`
        ADD COLUMN \`deleted_at\` DATETIME(6) NULL DEFAULT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    
    await queryRunner.query(`
      ALTER TABLE \`roles\`
        DROP COLUMN \`deleted_at\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`roles\`
        CHANGE \`updated_at\` \`updatedAt\`
          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
          ON UPDATE CURRENT_TIMESTAMP(6)
    `);

    await queryRunner.query(`
      ALTER TABLE \`roles\`
        CHANGE \`created_at\` \`createdAt\`
          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
    `);

  }

}
