import {
  Controller,
  UseGuards,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Req,
} from '@nestjs/common';

import { SupervisorsService } from '../../../service/Company/Supervisors/supervisors.service';
import { CreateSupervisorsDto } from '../../../dto/login-user/CreateSupervisorsDto.dto';
import { UpdateSupervisorsDto } from '../../../dto/login-user/UpdateSupervisorsDto.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

import type { RequestWithUser } from 'src/jwt/request-with-user.type';

@Controller('supervisors')
export class SupervisorsController {
  constructor(private readonly supervisorsService: SupervisorsService) {}

  @UseGuards(JwtAuthGuard)
  @Post('create')
  create(@Body() dto: CreateSupervisorsDto, @Req() req: RequestWithUser) {
    return this.supervisorsService.create(dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('all')
  findAll(@Req() req: RequestWithUser) {
    return this.supervisorsService.findAll(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('get/:storyId')
  findOne(@Param('storyId') storyId: string, @Req() req: RequestWithUser) {
    return this.supervisorsService.findOne(storyId, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('update/:storyId')
  update(
    @Param('storyId') storyId: string,
    @Body() dto: UpdateSupervisorsDto,
    @Req() req: RequestWithUser,
  ) {
    return this.supervisorsService.updateByStoryId(storyId, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('delete/:storyId')
  remove(@Param('storyId') storyId: string, @Req() req: RequestWithUser) {
    return this.supervisorsService.removeByStoryId(storyId, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('status/:storyId')
  companyActivateDeactivate(
    @Param('storyId') storyId: string,
    @Req() req: RequestWithUser,
  ) {
    return this.supervisorsService.companyActivateDeactivate(storyId, req.user);
  }
}
