// import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

// @Entity()
// export class CreateSupervisorsDto {
//   @PrimaryGeneratedColumn()
//   id: number;

//   @Column()
//   firstName: string;

//   @Column()
//   lastName: string;

//   @Column({ unique: true })
//   email: string;

//   @Column({ nullable: true })
//   phone: string;

//   // REQUIRED → You use this in service
//   @Column()
//   comp_story_id: number;
//   // REQUIRED → You generate this (MANA-001)
//   @Column({ unique: true })
//   Story_id: string;
// }

import { IsString, IsEmail, IsOptional } from 'class-validator';

export class CreateSupervisorsDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

