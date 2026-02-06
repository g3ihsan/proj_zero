import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1770196223437 implements MigrationInterface {
    name = 'InitialSchema1770196223437'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`user\` (\`id\` int NOT NULL AUTO_INCREMENT, \`Story_id\` varchar(255) NOT NULL DEFAULT 'AUTH-002', \`email\` varchar(255) NOT NULL DEFAULT 'default@email.com', \`password\` varchar(255) NOT NULL, \`isActive\` tinyint NOT NULL DEFAULT 1, \`role\` int NOT NULL DEFAULT '1', \`Comp_Story_id\` varchar(255) NULL, \`failedAttempts\` int NOT NULL DEFAULT '0', \`lockUntil\` timestamp NULL, \`refreshToken\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_965ac2459f95ed5f7b03b39eb5\` (\`Story_id\`), UNIQUE INDEX \`IDX_e12875dfb3b1d92d7d7c5377e2\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`roles\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` enum ('Superadmin', 'Company Admin', 'Manager', 'Supervisor', 'User') NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_648e3f5447f725579d7d4ffdfb\` (\`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`password_reset_token\` (\`id\` int NOT NULL AUTO_INCREMENT, \`Story_id\` varchar(255) NOT NULL, \`hashedToken\` varchar(255) NOT NULL, \`expiresAt\` datetime NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`company\` (\`id\` int NOT NULL AUTO_INCREMENT, \`Story_id\` varchar(255) NOT NULL, \`companyName\` varchar(255) NOT NULL, \`contactFirstName\` varchar(255) NOT NULL, \`contactLastName\` varchar(255) NOT NULL, \`contactEmail\` varchar(255) NOT NULL, \`contactPhone\` varchar(255) NOT NULL, UNIQUE INDEX \`IDX_43558f6152bdfedab7b92e6a65\` (\`contactEmail\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_43558f6152bdfedab7b92e6a65\` ON \`company\``);
        await queryRunner.query(`DROP TABLE \`company\``);
        await queryRunner.query(`DROP TABLE \`password_reset_token\``);
        await queryRunner.query(`DROP INDEX \`IDX_648e3f5447f725579d7d4ffdfb\` ON \`roles\``);
        await queryRunner.query(`DROP TABLE \`roles\``);
        await queryRunner.query(`DROP INDEX \`IDX_e12875dfb3b1d92d7d7c5377e2\` ON \`user\``);
        await queryRunner.query(`DROP INDEX \`IDX_965ac2459f95ed5f7b03b39eb5\` ON \`user\``);
        await queryRunner.query(`DROP TABLE \`user\``);
    }

}
