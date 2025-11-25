import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity()
export class Company {
  @PrimaryGeneratedColumn()
  id: string;

  @Column()
  Story_id: string;

  @Column()
  companyName: string;

  @Column()
  contactFirstName: string;

  @Column()
  contactLastName: string;

  @Column({ unique: true })
  contactEmail: string;

  @Column()
  contactPhone: string;
}
