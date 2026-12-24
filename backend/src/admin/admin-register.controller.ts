import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { RegisterAdminDto, RegisterAdminResponseDto, RegisterCurrentAdminDto } from './dto/register-admin.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, JwtPayload } from '../common/current-user.decorator';

@ApiTags('Admin')
@Controller('admin')
export class AdminRegisterController {
  constructor(private readonly admin: AdminService) {}

  @Post('register')
  @ApiOperation({ summary: 'Регистрация администратора и создание календаря' })
  @ApiResponse({ status: 201, type: RegisterAdminResponseDto })
  @ApiResponse({ status: 409, description: 'Телефон уже зарегистрирован' })
  register(@Body() dto: RegisterAdminDto): RegisterAdminResponseDto {
    return this.admin.register(dto);
  }

  @Post('register-current')
  @UseGuards(JwtAuthGuard)
  registerCurrent(@CurrentUser() user: JwtPayload, @Body() dto: RegisterCurrentAdminDto) {
    return this.admin.registerCurrent(user.sub, dto.businessName);
  }
}
