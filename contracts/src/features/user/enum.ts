export enum EUserLevels {
  PLATFORM_OWNER = 0,
  SUPER_ADMIN = 1,
  ADMIN = 2,
  STAFF = 3,
  CLIENT = 4,
}


export enum EUserGender {
  MALE = "male",
  FEMALE = "female", 
  OTHER = "other",
  /** Payback offered this too — kept so migrated users stay valid. */
  PREFER_NOT_TO_SAY = "prefer_not_to_say",
}