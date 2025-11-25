import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ManagersService } from '../../../service/Company/Managers/managers.service';
import { CreateManagerDto } from '../../../dto/login-user/CreateManagerDto.dto';
import { UpdateManagerDto } from '../../../dto/login-user/UpdateManagerDto.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

import type { RequestWithUser } from 'src/jwt/request-with-user.type';

@Controller('managers')
export class ManagersController {
  constructor(private readonly managersService: ManagersService) {}

  @UseGuards(JwtAuthGuard)
  @Post('create')
  create(@Body() dto: CreateManagerDto, @Req() req: RequestWithUser) {
    return this.managersService.create(dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('all')
  findAll(@Req() req: RequestWithUser) {
    return this.managersService.findAll(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('get/:storyId')
  findOne(@Param('storyId') storyId: string, @Req() req: RequestWithUser) {
    return this.managersService.findOne(storyId, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('update/:storyId')
  update(
    @Param('storyId') storyId: string,
    @Body() dto: UpdateManagerDto,
    @Req() req: RequestWithUser,
  ) {
    return this.managersService.updateByStoryId(storyId, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('delete/:storyId')
  remove(@Param('storyId') storyId: string, @Req() req: RequestWithUser) {
    return this.managersService.removeByStoryId(storyId, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('status/:storyId')
  companyACtivateDeactivate(
    @Param('storyId') story_id: string,
    @Req() req: RequestWithUser,
  ) {
    return this.managersService.companyActivateDeactivate(story_id, req.user);
  }
}
