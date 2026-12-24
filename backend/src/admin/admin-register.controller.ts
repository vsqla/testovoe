import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { RegisterAdminDto, RegisterAdminResponseDto } from './dto/register-admin.dto';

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
}
