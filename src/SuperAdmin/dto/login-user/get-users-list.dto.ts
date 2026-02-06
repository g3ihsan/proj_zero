import { IsOptional, IsEnum, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export enum UserTypeFilter {
  ALL = 'all',
  MANAGERS = 'managers',
  SUPERVISORS = 'supervisors',
}

export enum StatusFilter {
  ACTIVE = 'active',
  ARCHIVED = 'archived',
  ALL = 'all',
}

export enum SortBy {
  NAME = 'name',
  EMAIL = 'email',
  CREATED_DATE = 'createdAt',
  ROLE = 'role',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class GetUsersListDto {
  @IsOptional()
  @IsEnum(UserTypeFilter)
  type?: UserTypeFilter = UserTypeFilter.ALL;

  @IsOptional()
  @IsEnum(StatusFilter)
  status?: StatusFilter = StatusFilter.ACTIVE;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(SortBy)
  sortBy?: SortBy = SortBy.CREATED_DATE;

  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}