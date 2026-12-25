import { Controller, Delete, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserListItemDto } from './dto/user-list-item.dto';
import { toUserDto, UsersService } from './users.service';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Список всех пользователей (без авторизации)' })
  @ApiResponse({ status: 200, type: [UserListItemDto] })
  findAll(): UserListItemDto[] {
    return this.users.findAll().map((row) => ({
      ...toUserDto(row),
      isAdmin: this.users.hasAdminProfile(row.id),
    }));
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Удалить пользователя и связанные данные (без авторизации)' })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Пользователь удалён' })
  @ApiResponse({ status: 404, description: 'Пользователь не найден' })
  remove(@Param('id', ParseIntPipe) id: number): { ok: true } {
    this.users.remove(id);
    return { ok: true };
  }
}
