import GymOwnerTable from "../../components/gym-owner/GymOwnerTable";

const GymOwnerManagement = () => {
  return (
    <div>
      <div style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <div style={{ width: "4px", height: "20px", background: "linear-gradient(180deg, #0d9488, #2dd4bf)", borderRadius: "4px" }} />
          <h4 className="fw700 mb-0" style={{ fontSize: "1.15rem" }}>
            <span style={{ color: "#111827" }}>GYM OWNER</span>
            <span style={{ color: "#0d9488" }}> MANAGEMENT</span>
          </h4>
        </div>
        <p style={{ color: "#999", marginBottom: 0, paddingLeft: "14px", fontSize: "13px" }}>
          Manage gym owner accounts, subscriptions, and plan credits.
        </p>
      </div>
      <GymOwnerTable />
    </div>
  );
};

export default GymOwnerManagement;
