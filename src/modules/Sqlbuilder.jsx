import React, { useState } from "react";
import {
    Card,
    Button,
    Input,
    Space,
    Typography,
    Select,
    message
} from "antd";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { DndContext, closestCenter } from "@dnd-kit/core";
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const { Text } = Typography;

///////////////////////
// Templates
///////////////////////
const templates = {
    visit_base: `SELECT  
  v.visit_id ,
  v.visit_date ,
  TO_CHAR(v.visit_date::date, 'Day') AS day_name,
  imed_get_opd_doctor_main_code(v.visit_id) doctor_eid,
  case when v.fix_visit_type_id  = '1' then 'IPD'
  when v.fix_visit_type_id = '0' then 'OPD' end visit_type
FROM patient p
JOIN visit v ON v.patient_id = p.patient_id
where 
  v.active = '1'
  AND (p.is_death IS NULL OR p.is_death = '0')
  AND v.visit_date::date BETWEEN '{{startDate}}' AND '{{endDate}}'
  and v.fix_visit_type_id  = '0'`,

    diagnosis_base: `SELECT
  di.visit_id,
  di.icd10_code,
  big.icd10_desc
FROM diagnosis_icd10 di
JOIN bhh_icd10_group big ON big.icd10_code = di.icd10_code
WHERE di.fix_diagnosis_type_id = '1'`,

    receipt_data: `select
  r.receipt_id,
  r.receive_date,
  r.patient_id,
  r.visit_id,
  bd.description as department_name,
  sum(rroi.paid::decimal) AS paid
from receipt r
left join receipt_revenue_order_interface rroi on r.receipt_id = rroi.receipt_id
left join base_service_point bsp on rroi.patient_location = bsp.base_service_point_id
left join base_department bd on bsp.base_department_id = bd.base_department_id
where r.receive_date between '{{startDate}}' and '{{endDate}}'
and r.fix_receipt_type_id IN ('1', '7') and r.fix_receipt_status_id = '2'
group by r.receipt_id, r.receive_date, r.patient_id, r.visit_id, bd.description`
};

///////////////////////
// Utils
///////////////////////
const applyTemplate = (sql, props) => {
    let result = sql;
    Object.keys(props || {}).forEach((key) => {
        result = result.replaceAll(`{{${key}}}`, props[key] || "");
    });
    return result;
};

///////////////////////
// Factory
///////////////////////
const createCTE = (id) => ({
    id,
    name: `cte_${id}`,
    sql: "SELECT * FROM table_name",
    properties: {
        startDate: "",
        endDate: ""
    }
});

///////////////////////
// Sortable Item
///////////////////////
const SortableItem = ({ id, children }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 999 : "auto",
        opacity: isDragging ? 0.9 : 1
    };

    return (
        <div ref={setNodeRef} style={style}>
            {children({ attributes, listeners })}
        </div>
    );
};

///////////////////////
// CTE Block
///////////////////////
const CTEBlock = ({ cte, onChange, onDelete, dragHandle }) => {
    const [collapsed, setCollapsed] = useState(false);

    return (
        <Card
            title={
                <Space>
                    <div
                        {...dragHandle.listeners}
                        {...dragHandle.attributes}
                        style={{
                            cursor: "grab",
                            padding: "2px 6px",
                            border: "1px solid #ddd",
                            borderRadius: 4
                        }}
                    >
                        ⠿
                    </div>

                    <Text strong>{cte.name}</Text>
                </Space>
            }
            style={{ marginBottom: 16 }}
            extra={
                <Space>
                    <Button
                        size="small"
                        onClick={() => {
                            navigator.clipboard.writeText(cte.sql);
                            message.success("CTE Copied!");
                        }}
                    >
                        Copy
                    </Button>

                    <Button size="small" onClick={() => setCollapsed(!collapsed)}>
                        {collapsed ? "Expand" : "Collapse"}
                    </Button>

                    <Button danger type="text" onClick={onDelete}>
                        Delete
                    </Button>
                </Space>
            }
        >
            {!collapsed && (
                <Space direction="vertical" style={{ width: "100%" }}>
                    {/* Template */}
                    <Select
                        placeholder="Select Template"
                        allowClear
                        onChange={(value) => {
                            if (!value) return;

                            if (cte.sql && cte.sql !== "SELECT * FROM table_name") {
                                const ok = window.confirm("Replace current SQL?");
                                if (!ok) return;
                            }

                            onChange({
                                ...cte,
                                name: value,
                                sql: templates[value]
                            });
                        }}
                        options={Object.keys(templates).map((key) => ({
                            label: key,
                            value: key
                        }))}
                    />

                    {/* Properties */}
                    <Space>
                        <Input
                            placeholder="startDate"
                            value={cte.properties?.startDate}
                            onChange={(e) =>
                                onChange({
                                    ...cte,
                                    properties: {
                                        ...cte.properties,
                                        startDate: e.target.value
                                    }
                                })
                            }
                        />
                        <Input
                            placeholder="endDate"
                            value={cte.properties?.endDate}
                            onChange={(e) =>
                                onChange({
                                    ...cte,
                                    properties: {
                                        ...cte.properties,
                                        endDate: e.target.value
                                    }
                                })
                            }
                        />
                    </Space>

                    <Input
                        size="large"
                        value={cte.name}
                        onChange={(e) => onChange({ ...cte, name: e.target.value })}
                    />

                    <Input.TextArea
                        rows={6}
                        value={cte.sql}
                        onChange={(e) => onChange({ ...cte, sql: e.target.value })}
                    />
                </Space>
            )}
        </Card>
    );
};

///////////////////////
// Generate SQL
///////////////////////
const generateSQL = (ctes, finalSQL) => {
    const cteSQL = ctes
        .map((c) => {
            const parsed = applyTemplate(c.sql, c.properties);
            return `${c.name} AS (\n${parsed}\n)`;
        })
        .join(",\n");

    return `WITH\n${cteSQL}\n\n${finalSQL}`;
};

///////////////////////
// App
///////////////////////
export default function App() {
    const [ctes, setCtes] = useState([createCTE(1)]);
    const [finalSQL, setFinalSQL] = useState("SELECT * FROM cte_1");

    const addCTE = () => {
        const id = Date.now();
        setCtes([...ctes, createCTE(id)]);
    };

    const updateCTE = (id, updated) => {
        setCtes(ctes.map((c) => (c.id === id ? updated : c)));
    };

    const deleteCTE = (id) => {
        setCtes(ctes.filter((c) => c.id !== id));
    };

    const handleDragEnd = (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = ctes.findIndex((c) => c.id === active.id);
        const newIndex = ctes.findIndex((c) => c.id === over.id);

        const newItems = [...ctes];
        const [moved] = newItems.splice(oldIndex, 1);
        newItems.splice(newIndex, 0, moved);

        setCtes(newItems);
    };

    return (
        <div style={{ padding: 24, maxWidth: 900, margin: "0 auto" }}>
            <Card
                title="CTE SQL Builder"
                extra={<Button icon={<PlusOutlined />} onClick={addCTE}>Add CTE</Button>}
            >
                <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext
                        items={ctes.map((c) => c.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        {ctes.map((cte) => (
                            <SortableItem key={cte.id} id={cte.id}>
                                {(dragHandle) => (
                                    <CTEBlock
                                        cte={cte}
                                        dragHandle={dragHandle}
                                        onChange={(updated) => updateCTE(cte.id, updated)}
                                        onDelete={() => deleteCTE(cte.id)}
                                    />
                                )}
                            </SortableItem>
                        ))}
                    </SortableContext>
                </DndContext>
            </Card>

            <Card title="Final Query" style={{ marginTop: 16 }}>
                <Input.TextArea
                    rows={6}
                    value={finalSQL}
                    onChange={(e) => setFinalSQL(e.target.value)}
                />
            </Card>

            <Card
                title="Preview SQL"
                style={{ marginTop: 16 }}
                extra={
                    <Button
                        onClick={() => {
                            navigator.clipboard.writeText(generateSQL(ctes, finalSQL));
                            message.success("Copied!");
                        }}
                    >
                        Copy All
                    </Button>
                }
            >
                <pre style={{ whiteSpace: "pre-wrap" }}>
                    {generateSQL(ctes, finalSQL)}
                </pre>
            </Card>
        </div>
    );
}

