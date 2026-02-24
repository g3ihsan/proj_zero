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
  ParseIntPipe,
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
  @Get('get/:id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.managersService.findOne(id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('update/:id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateManagerDto,
    @Req() req: RequestWithUser,
  ) {
    return this.managersService.updateById(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('delete/:id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.managersService.removeById(id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('status/:id')
  activateDeactivate(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.managersService.companyActivateDeactivate(id, req.user);
  }
}