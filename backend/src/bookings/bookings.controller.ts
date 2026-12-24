import { Body, Controller, Delete, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingDto } from '../common/dto/booking.dto';
import { CurrentUser, JwtPayload } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@ApiTags('Bookings')
@Controller('bookings')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('jwt')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Записаться на слот (требуется подтверждённый по 0000 телефон)' })
  @ApiResponse({ status: 201, type: BookingDto })
  @ApiResponse({ status: 400, description: 'Слот не соответствует расписанию' })
  @ApiResponse({ status: 403, description: 'Телефон не совпадает с авторизованным' })
  @ApiResponse({ status: 409, description: 'Превышено количество участников / слот занят' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingDto> {
    return this.bookings.create(user, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Отменить свою запись (место снова становится доступным)' })
  @ApiParam({ name: 'id', example: 12 })
  @ApiResponse({ status: 200, type: BookingDto })
  @ApiResponse({ status: 403, description: 'Нельзя отменить чужую запись' })
  @ApiResponse({ status: 404, description: 'Запись не найдена' })
  cancel(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<BookingDto> {
    return this.bookings.cancel(user, id);
  }
}
