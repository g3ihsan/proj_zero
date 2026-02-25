import { MigrationInterface, QueryRunner } from "typeorm";

export class AddJobAndSorSchema1772000000000 implements MigrationInterface {
  name = 'AddJobAndSorSchema1772000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`units\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`name\` VARCHAR(255) NOT NULL,
        \`status\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`jobs\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`job_num\` VARCHAR(50) NOT NULL,
        \`comp_id\` BIGINT NOT NULL,
        \`aroflo_no\` VARCHAR(50) NULL,
        \`aroflow_url\` TEXT NULL,
        \`category\` ENUM('Civil', 'Normal') NOT NULL,
        \`type\` ENUM('Fixed', 'Variable') NOT NULL,
        \`job_status\` ENUM('Open', 'Rejected', 'Completed', 'Archived') NOT NULL,
        \`manager_id\` BIGINT NOT NULL,
        \`scope\` TEXT NULL,
        \`overtime\` INT NOT NULL DEFAULT 8,
        \`status\` TINYINT(1) NOT NULL DEFAULT 1,
        \`est_boq\` TINYINT(1) NOT NULL DEFAULT 1,
        \`site_id_same\` TINYINT(1) NOT NULL DEFAULT 1,
        \`start_date\` DATETIME NOT NULL,
        \`end_date\` DATETIME NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_jobs_job_num\` (\`job_num\`),
        INDEX \`IDX_jobs_job_num\` (\`job_num\`),
        INDEX \`IDX_jobs_aroflo_no\` (\`aroflo_no\`),
        INDEX \`IDX_jobs_comp_id\` (\`comp_id\`),
        INDEX \`IDX_jobs_manager_id\` (\`manager_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`job_id\` BIGINT NOT NULL,
        \`quote_date\` DATE NOT NULL,
        \`disclaimer\` TEXT NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_job_id\` (\`job_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_sections\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`sor_id\` BIGINT NOT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_sections_sor_id\` (\`sor_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_subsections\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`section_id\` BIGINT NOT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_subsections_section_id\` (\`section_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_items\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`subsec_id\` BIGINT NOT NULL,
        \`item_code\` VARCHAR(50) NOT NULL,
        \`notes\` TEXT NOT NULL,
        \`price\` DECIMAL(10,2) NOT NULL,
        \`unit_id\` BIGINT NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_items_subsec_id\` (\`subsec_id\`),
        INDEX \`IDX_sor_items_unit_id\` (\`unit_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`customers\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`comp_id\` BIGINT NOT NULL,
        \`business_name\` VARCHAR(255) NOT NULL,
        \`name\` VARCHAR(255) NOT NULL,
        \`email\` VARCHAR(255) NOT NULL,
        \`phone\` VARCHAR(50) NOT NULL,
        \`site_address\` VARCHAR(500) NOT NULL,
        \`site_name\` VARCHAR(255) NULL,
        \`site_phone\` VARCHAR(50) NULL,
        \`site_email\` VARCHAR(255) NULL,
        \`site_same\` TINYINT(1) NOT NULL DEFAULT 0,
        \`status\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_by\` BIGINT NOT NULL,
        \`updated_by\` BIGINT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_customers_comp_id_business_name\` (\`comp_id\`, \`business_name\`),
        INDEX \`IDX_customers_created_by\` (\`created_by\`),
        INDEX \`IDX_customers_updated_by\` (\`updated_by\`),
        INDEX \`IDX_customers_comp_id\` (\`comp_id\`),
        INDEX \`IDX_customers_business_name_email_phone_site_address_status_name\` (
          \`business_name\`(100),
          \`email\`(100),
          \`phone\`(20),
          \`site_address\`(150),
          \`status\`,
          \`name\`(100)
        )
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`job_customers\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`job_id\` BIGINT NOT NULL,
        \`cust_id\` BIGINT NOT NULL,
        \`business_name\` VARCHAR(255) NOT NULL,
        \`name\` VARCHAR(255) NOT NULL,
        \`email\` VARCHAR(255) NOT NULL,
        \`phone\` VARCHAR(50) NOT NULL,
        \`site_same\` TINYINT(1) NOT NULL DEFAULT 1,
        \`site_name\` VARCHAR(255) NULL,
        \`site_email\` VARCHAR(255) NULL,
        \`site_phone\` VARCHAR(50) NULL,
        \`site_address\` VARCHAR(500) NOT NULL,
        \`created_by\` BIGINT NOT NULL,
        \`updated_by\` BIGINT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_job_customers_job_id\` (\`job_id\`),
        INDEX \`IDX_job_customers_cust_id_job_id\` (\`cust_id\`, \`job_id\`),
        INDEX \`IDX_job_customers_created_by\` (\`created_by\`),
        INDEX \`IDX_job_customers_updated_by\` (\`updated_by\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`job_supervisor\` (
        \`job_id\` BIGINT NOT NULL,
        \`supervisor_id\` BIGINT NOT NULL,
        PRIMARY KEY (\`job_id\`, \`supervisor_id\`),
        INDEX \`IDX_job_supervisor_supervisor_id\` (\`supervisor_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`job_log\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`job_id\` BIGINT NOT NULL,
        \`action_type\` ENUM(
          'job_created',
          'job_updated',
          'job_archived',
          'supervisor_assigned',
          'sor_created',
          'sor_copied',
          'sor_sent',
          'sor_approved',
          'boq_created',
          'boq_submitted',
          'boq_approved',
          'docket_linked',
          'price_review_keep',
          'price_review_updated'
        ) NOT NULL,
        \`user_id\` BIGINT NOT NULL,
        \`comments\` TEXT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_job_log_job_id\` (\`job_id\`),
        INDEX \`IDX_job_log_user_id\` (\`user_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_templates\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`comp_id\` BIGINT NOT NULL,
        \`name\` VARCHAR(255) NOT NULL,
        \`status\` ENUM('Default', 'Standard') NOT NULL,
        \`disclaimer\` TEXT NOT NULL,
        \`created_by\` BIGINT NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_templates_comp_id\` (\`comp_id\`),
        INDEX \`IDX_sor_templates_status\` (\`status\`),
        INDEX \`IDX_sor_templates_created_by\` (\`created_by\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_template_sections\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`template_id\` BIGINT NOT NULL,
        \`section_name\` VARCHAR(255) NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_template_sections_template_id\` (\`template_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_template_section_rows\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`section_id\` BIGINT NOT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_template_section_rows_section_id\` (\`section_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`sor_template_section_row_items\` (
        \`id\` BIGINT NOT NULL AUTO_INCREMENT,
        \`row_id\` BIGINT NOT NULL,
        \`item_code\` VARCHAR(50) NOT NULL,
        \`notes\` TEXT NOT NULL,
        \`price\` DECIMAL(10,2) NOT NULL,
        \`unit_id\` BIGINT NOT NULL,
        \`created_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        \`deleted_at\` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`IDX_sor_template_section_row_items_row_id\` (\`row_id\`),
        INDEX \`IDX_sor_template_section_row_items_unit_id\` (\`unit_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await queryRunner.query(`
      ALTER TABLE \`jobs\`
      ADD CONSTRAINT \`FK_jobs_comp_id\`
        FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_jobs_manager_id\`
        FOREIGN KEY (\`manager_id\`) REFERENCES \`managers\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor\`
      ADD CONSTRAINT \`FK_sor_job_id\`
        FOREIGN KEY (\`job_id\`) REFERENCES \`jobs\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_sections\`
      ADD CONSTRAINT \`FK_sor_sections_sor_id\`
        FOREIGN KEY (\`sor_id\`) REFERENCES \`sor\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_subsections\`
      ADD CONSTRAINT \`FK_sor_subsections_section_id\`
        FOREIGN KEY (\`section_id\`) REFERENCES \`sor_sections\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_items\`
      ADD CONSTRAINT \`FK_sor_items_subsec_id\`
        FOREIGN KEY (\`subsec_id\`) REFERENCES \`sor_subsections\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_sor_items_unit_id\`
        FOREIGN KEY (\`unit_id\`) REFERENCES \`units\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`customers\`
      ADD CONSTRAINT \`FK_customers_comp_id\`
        FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_customers_created_by\`
        FOREIGN KEY (\`created_by\`) REFERENCES \`user\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_customers_updated_by\`
        FOREIGN KEY (\`updated_by\`) REFERENCES \`user\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`job_customers\`
      ADD CONSTRAINT \`FK_job_customers_job_id\`
        FOREIGN KEY (\`job_id\`) REFERENCES \`jobs\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_job_customers_cust_id\`
        FOREIGN KEY (\`cust_id\`) REFERENCES \`customers\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_job_customers_created_by\`
        FOREIGN KEY (\`created_by\`) REFERENCES \`user\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_job_customers_updated_by\`
        FOREIGN KEY (\`updated_by\`) REFERENCES \`user\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`job_supervisor\`
      ADD CONSTRAINT \`FK_job_supervisor_job_id\`
        FOREIGN KEY (\`job_id\`) REFERENCES \`jobs\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_job_supervisor_supervisor_id\`
        FOREIGN KEY (\`supervisor_id\`) REFERENCES \`supervisors\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`job_log\`
      ADD CONSTRAINT \`FK_job_log_job_id\`
        FOREIGN KEY (\`job_id\`) REFERENCES \`jobs\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_job_log_user_id\`
        FOREIGN KEY (\`user_id\`) REFERENCES \`user\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_templates\`
      ADD CONSTRAINT \`FK_sor_templates_comp_id\`
        FOREIGN KEY (\`comp_id\`) REFERENCES \`company\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_sor_templates_created_by\`
        FOREIGN KEY (\`created_by\`) REFERENCES \`user\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_template_sections\`
      ADD CONSTRAINT \`FK_sor_template_sections_template_id\`
        FOREIGN KEY (\`template_id\`) REFERENCES \`sor_templates\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_template_section_rows\`
      ADD CONSTRAINT \`FK_sor_template_section_rows_section_id\`
        FOREIGN KEY (\`section_id\`) REFERENCES \`sor_template_sections\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE \`sor_template_section_row_items\`
      ADD CONSTRAINT \`FK_sor_template_section_row_items_row_id\`
        FOREIGN KEY (\`row_id\`) REFERENCES \`sor_template_section_rows\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE,
      ADD CONSTRAINT \`FK_sor_template_section_row_items_unit_id\`
        FOREIGN KEY (\`unit_id\`) REFERENCES \`units\` (\`id\`)
        ON DELETE CASCADE ON UPDATE CASCADE
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_template_section_row_items\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_template_section_rows\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_template_sections\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_templates\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`job_log\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`job_supervisor\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`job_customers\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`customers\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_items\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_subsections\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor_sections\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`sor\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`jobs\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`units\``);
  }
}
