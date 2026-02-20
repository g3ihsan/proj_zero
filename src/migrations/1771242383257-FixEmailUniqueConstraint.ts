import { MigrationInterface, QueryRunner } from "typeorm";

export class FixEmailUniqueConstraint1771242383257 implements MigrationInterface {

      name = 'FixEmailUniqueConstraint1771242383257';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`user\` 
      DROP INDEX \`IDX_e12875dfb3b1d92d7d7c5377e2\`
    `).catch(() => {
      return queryRunner.query(`
        ALTER TABLE \`user\` 
        DROP INDEX \`email\`
      `);
    });

    await queryRunner.query(`
      ALTER TABLE \`user\` 
      ADD UNIQUE INDEX \`IDX_email_company\` (\`email\`, \`Comp_Story_id\`)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    
    await queryRunner.query(`
      ALTER TABLE \`user\` 
      DROP INDEX \`IDX_email_company\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`user\` 
      ADD UNIQUE INDEX \`email\` (\`email\`)
    `);
  }

}
