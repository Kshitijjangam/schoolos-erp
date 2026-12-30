import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { AuthUser } from '@schoolos/types';
import { CurrentUser, Public } from '../../common/decorators';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(4)
  password!: string;

  @IsOptional()
  @IsString()
  mfaCode?: string;
}

class RefreshDto {
  @IsString()
  refreshToken!: string;
}

class LanguageDto {
  @IsIn(['en', 'mr'])
  language!: 'en' | 'mr';
}

class MfaCodeDto {
  @IsString()
  code!: string;
}

class ChangePasswordDto {
  @IsString()
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: any) {
    return this.authService.login(
      dto.email,
      dto.password,
      dto.mfaCode,
      req.headers['user-agent'],
      req.ip,
    );
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Post('logout')
  logout(@Req() req: any, @CurrentUser() user: AuthUser) {
    return this.authService.logout(req.sessionId, user);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @ApiBearerAuth()
  @Patch('language')
  language(@CurrentUser() user: AuthUser, @Body() dto: LanguageDto) {
    return this.authService.updateLanguage(user, dto.language);
  }

  @ApiBearerAuth()
  @Post('mfa/setup')
  setupMfa(@CurrentUser() user: AuthUser) {
    return this.authService.setupMfa(user);
  }

  @ApiBearerAuth()
  @Post('mfa/enable')
  enableMfa(@CurrentUser() user: AuthUser, @Body() dto: MfaCodeDto) {
    return this.authService.enableMfa(user, dto.code);
  }

  @ApiBearerAuth()
  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser) {
    return this.authService.listSessions(user);
  }

  @ApiBearerAuth()
  @Delete('sessions/:id')
  revoke(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.authService.revokeSession(user, id);
  }

  @ApiBearerAuth()
  @Post('change-password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user, dto.currentPassword, dto.newPassword);
  }
}
