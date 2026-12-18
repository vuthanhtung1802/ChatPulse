import { IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateGroupDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  groupName?: string;

  @IsOptional()
  @IsString()
  groupAvatar?: string;
}
