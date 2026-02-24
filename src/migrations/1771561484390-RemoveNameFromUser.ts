import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class RemoveNameFromUser1771561484390 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('user');
    const nameColumn = table?.findColumnByName('name');
    if (nameColumn) {
        await queryRunner.dropColumn("user", "name");
    }
}

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn(
            "user",
            new TableColumn({
                name: "name",
                type: "varchar",
                isNullable: true,
            })
        );
    }
}
