import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RequestCodeDto, RequestCodeResponseDto } from './dto/request-code.dto';
import { AuthResponseDto, VerifyCodeDto } from './dto/verify-code.dto';
import { CurrentUser, JwtPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { toUserDto, UsersService } from '../users/users.service';
import { UserDto } from '../common/dto/user.dto';
import { UpdateProfileDto } from './dto/profile.dto';
import { DatabaseService } from '../database/database.service';
import { JwtService } from '@nestjs/jwt';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  @Post('request-code')
  @ApiOperation({ summary: 'Запросить код подтверждения телефона (тестовый код 0000)' })
  @ApiResponse({ status: 201, type: RequestCodeResponseDto })
  requestCode(@Body() dto: RequestCodeDto): RequestCodeResponseDto {
    return this.auth.requestCode(dto.phone);
  }

  @Post('verify-code')
  @ApiOperation({ summary: 'Подтвердить код 0000 и получить JWT' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 400, description: 'Неверный или просроченный код' })
  verifyCode(@Body() dto: VerifyCodeDto): AuthResponseDto {
    return this.auth.verifyCode(dto.phone, dto.code, dto.firstName, dto.lastName);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('jwt')
  @ApiOperation({ summary: 'Текущий пользователь по JWT' })
  @ApiResponse({ status: 200, type: UserDto })
  @ApiResponse({ status: 401, description: 'Не авторизован' })
  me(@CurrentUser() user: JwtPayload): UserDto {
    return toUserDto(this.users.getByIdOrFail(user.sub));
  }

  @Post('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('jwt')
  @ApiOperation({ summary: 'Обновить имя и фамилию текущего пользователя' })
  profile(@CurrentUser() user: JwtPayload, @Body() dto: UpdateProfileDto) {
    const updated = this.users.updateProfile(user.sub, dto.firstName, dto.lastName);
    return {
      accessToken: this.jwt.sign({ sub: updated.id, phone: updated.phone }),
      user: toUserDto(updated),
    };
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('jwt')
  status(@CurrentUser() user: JwtPayload) {
    const profile = toUserDto(this.users.getByIdOrFail(user.sub));
    const adminProfile = this.db.db
      .prepare('SELECT id FROM admin_profiles WHERE user_id = ?')
      .get(user.sub);
    return {
      user: profile,
      profileComplete: !!profile.firstName?.trim() && profile.firstName !== 'Клиент' && !!profile.lastName?.trim(),
      hasAdminProfile: !!adminProfile,
    };
  }
}
