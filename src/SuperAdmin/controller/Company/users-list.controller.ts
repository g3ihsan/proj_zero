import { Controller, Get, Query, UseGuards, Req, Post, Body } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { GetUsersListDto } from '../../dto/login-user/get-users-list.dto';
import { UsersListService } from '../../service/Company/users-list.service';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { ArchiveUserDto } from 'src/SuperAdmin/dto/login-user/archive-user.dto';

@Controller('users')
export class UsersListController {
  constructor(private readonly usersListService: UsersListService) {}

  @UseGuards(JwtAuthGuard)
  @Get('list')
  async getUsersList(
    @Query() filters: GetUsersListDto,
    @Req() req: RequestWithUser,
  ) {
    return this.usersListService.getUsersList(filters, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('archive')
  async archiveUser(
    @Body() dto: ArchiveUserDto,
    @Req() req: RequestWithUser,
  ) {
    return this.usersListService.archiveUser(dto.storyId, req.user);
  }

  // Unarchive User (Set isActive = true)
  @UseGuards(JwtAuthGuard)
  @Post('unarchive')
  async unarchiveUser(
    @Body() dto: ArchiveUserDto,
    @Req() req: RequestWithUser,
  ) {
    return this.usersListService.unarchiveUser(dto.storyId, req.user);
  }

  // Get User Status
  @UseGuards(JwtAuthGuard)
  @Get('status')
  async getUserStatus(
    @Query('storyId') storyId: string,
    @Req() req: RequestWithUser,
  ) {
    return this.usersListService.getUserStatus(storyId, req.user);
  }
}