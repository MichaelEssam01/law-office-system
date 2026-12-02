using LawOffice.Domain.Common;

namespace LawOffice.Domain.Entities;

public class OfficeAppointment : BaseEntity
{
    public DateTime ScheduledAt { get; set; } // اليوم والساعة
    public string PersonName { get; set; } = string.Empty; // الشخص
    public string Location { get; set; } = string.Empty; // المكان
    public string Subject { get; set; } = string.Empty; // الموضوع

    public Guid? AssistantLawyerId { get; set; } // المحامي المساعد
    public virtual User? AssistantLawyer { get; set; }

    public Guid CreatedBy { get; set; }
}
