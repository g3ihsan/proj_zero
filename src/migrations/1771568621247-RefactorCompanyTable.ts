import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorCompanyTable1771568621247 implements MigrationInterface {

    name = 'RefactorCompanyTable1771568621247';

  public async up(queryRunner: QueryRunner): Promise<void> {
    
    const indexes = await queryRunner.query(`
    SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'company'
    AND INDEX_NAME = 'IDX_43558f6152bdfedab7b92e6a65'
    LIMIT 1
`);
if (indexes.length > 0) {
    await queryRunner.query(`ALTER TABLE \`company\` DROP INDEX \`IDX_43558f6152bdfedab7b92e6a65\``);
}

    await queryRunner.query(`
      ALTER TABLE \`company\`
        CHANGE \`Story_id\`          \`story_id\`          VARCHAR(255) NOT NULL,
        CHANGE \`companyName\`       \`company_name\`      VARCHAR(255) NOT NULL,
        CHANGE \`contactFirstName\`  \`contact_first_name\` VARCHAR(255) NOT NULL,
        CHANGE \`contactLastName\`   \`contact_last_name\`  VARCHAR(255) NOT NULL,
        CHANGE \`contactEmail\`      \`contact_email\`     VARCHAR(255) NOT NULL,
        CHANGE \`contactPhone\`      \`contact_phone\`     VARCHAR(255) NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        MODIFY \`id\` BIGINT NOT NULL AUTO_INCREMENT
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        ADD COLUMN \`status\`     TINYINT(1)  NOT NULL DEFAULT 1      AFTER \`contact_phone\`,
        ADD COLUMN \`created_at\` TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER \`status\`,
        ADD COLUMN \`updated_at\` TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER \`created_at\`,
        ADD COLUMN \`deleted_at\` TIMESTAMP   NULL DEFAULT NULL        AFTER \`updated_at\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        ADD UNIQUE INDEX \`UQ_company_contact_email\` (\`contact_email\`)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {

    await queryRunner.query(`
      ALTER TABLE \`company\`
        DROP INDEX \`UQ_company_contact_email\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        DROP COLUMN \`deleted_at\`,
        DROP COLUMN \`updated_at\`,
        DROP COLUMN \`created_at\`,
        DROP COLUMN \`status\`
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        MODIFY \`id\` INT NOT NULL AUTO_INCREMENT
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        CHANGE \`story_id\`          \`Story_id\`         VARCHAR(255) NOT NULL,
        CHANGE \`company_name\`      \`companyName\`      VARCHAR(255) NOT NULL,
        CHANGE \`contact_first_name\` \`contactFirstName\` VARCHAR(255) NOT NULL,
        CHANGE \`contact_last_name\`  \`contactLastName\`  VARCHAR(255) NOT NULL,
        CHANGE \`contact_email\`     \`contactEmail\`     VARCHAR(255) NOT NULL,
        CHANGE \`contact_phone\`     \`contactPhone\`     VARCHAR(255) NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE \`company\`
        ADD UNIQUE INDEX \`IDX_43558f6152bdfedab7b92e6a65\` (\`contactEmail\`)
    `);
  }

}
