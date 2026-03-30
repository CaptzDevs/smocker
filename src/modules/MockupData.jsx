import React, { useRef, useState } from "react";
import { faker } from "@faker-js/faker";
import * as XLSX from "xlsx";
import { toPng } from "html-to-image";

import {
    Button,
    Input,
    Select,
    Space,
    Table,
    Card,
    InputNumber,
    Typography,
    Flex,
    Form
} from "antd";

import {
    DndContext,
    closestCenter
} from "@dnd-kit/core";

import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
    arrayMove
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";
import { expressions } from "@/template/expression";
import { ChartBar } from "@/components/ChartBar";


const { Title } = Typography;
function toTitleCase(str) {
    return str
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, s => s.toUpperCase())
        .trim();
}

const toLabel = (key) => {
    const acronyms = ["uuid", "ip", "url", "id", "th", 'hn'];

    return key
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .split(" ")
        .map((w) =>
            acronyms.includes(w.toLowerCase())
                ? w.toUpperCase()
                : w.charAt(0).toUpperCase() + w.slice(1)
        )
        .join(" ");
};

const schemaRules = [
    {
        name: "running Number",
        template: "{{runningNumber:start=1,pad=1}}",
        templateType: "runningNumber",
        match: ({ type, option }) => type.includes("int") && option.includes("pk"),
    },
    {
        name: "Int",
        template: "{{number}}",
        templateType: "runningNumber",
        match: ({ type }) => type.includes("int"),
    },
    {
        name: "Decimal",
        template: "{{float}}",
        templateType: "Decimal",
        match: ({ type }) => type.includes("decimal"),
    },
    {
        name: "UUID",
        template: "{{uuid}}",
        match: ({ type }) => type.includes("uuid"),
    },
    {
        name: "Text",
        template: "{{lorem:1}}",
        templateType: "Lorem",
        match: ({ type }) => type.includes("varchar"),
    },
    {
        name: "Description",
        template: "{{sentence:5}}",
        templateType: "Sentence",
        match: ({ name, type }) =>
            ["description", "note", "remark"].some(t => name.includes(t)) &&
            (type.includes("varchar") || type.includes("text")),
    },

    {
        name: "Boolean",
        template: "{{enum:true,false}}",
        templateType: "Boolean",
        match: ({ type }) => type.includes("bool"),
    },
    {
        name: "Date Time",
        template: "{{datetime}}",
        match: ({ type }) =>
            type.includes("timestamp") || type.includes("date"),
    }
];

const fakerOptions = Object.entries(expressions).map(([groupName, group]) => ({
    label: toTitleCase(groupName),
    options: Object.keys(group).map((key) => ({
        label: toLabel(key),
        value: `template:${groupName}.${key}`,
        template: `{{${key}}}`
    }))
}));

const allOptions = fakerOptions.flatMap(g => g.options);

const flatExpressions = Object.values(expressions)
    .reduce((acc, group) => ({ ...acc, ...group }), {});

export default function MockupData() {
    const [schemaText, setSchemaText] = useState("");
    const [columns, setColumns] = useState([
        { id: crypto?.randomUUID?.() || Math.random().toString(36).slice(2), name: "name", type: undefined, template: "" }
    ]);
    const [rows, setRows] = useState(10);
    const [data, setData] = useState([]);

    const addColumn = () => {
        setColumns([
            ...columns,
            {
                id: crypto?.randomUUID?.() || Math.random().toString(36).slice(2),
                name: "",
                type: undefined,
                template: ""
            }
        ]);
    };

    const removeColumn = (id) => {
        setColumns(columns.filter((c) => c.id !== id));
    };

    const updateColumn = (id, field, value) => {
        setColumns((cols) =>
            cols.map((c) =>
                c.id === id ? { ...c, [field]: value } : c
            )
        );
    };

    const handleDragEnd = (event) => {
        const { active, over } = event;

        if (!over || active.id === over.id) return;

        setColumns((items) => {
            const oldIndex = items.findIndex((i) => i.id === active.id);
            const newIndex = items.findIndex((i) => i.id === over.id);

            return arrayMove(items, oldIndex, newIndex);
        });
    };

    const generateColumnsFromSchema = () => {

        const templateLookup = fakerOptions
            .flatMap(g => g.options)
            .filter(o => o.template)
            .reduce((acc, o) => {
                acc[o.template] = o.value;
                return acc;
            }, {});

        const lines = schemaText
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean);

        const newColumns = lines.map((line) => {
            const [nameRaw, typeRaw = "", optionRaw = ""] = line.split(/\s+/);

            const name = nameRaw.toLowerCase();
            const type = typeRaw.toLowerCase();
            const option = optionRaw.toLowerCase();

            let template = "";
            let templateType = "";

            for (const rule of schemaRules) {
                if (rule.match({ name, type, option })) {
                    template = rule.template;
                    templateType = rule.templateType;
                    break;
                }
            }

            return {
                id: crypto?.randomUUID?.() || Math.random().toString(36).slice(2),
                name: nameRaw, // ใช้ original
                type: templateLookup[template] || templateType, // ⭐ สำคัญ
                template
            };
        });

        setColumns(newColumns);
    };

    /*  function parseTemplate(template, index) {
   
     const match = template.match(/^{{(.*?)}}$/);
   
     if (match) {
       const expr = match[1];
       const [type, params] = expr.split(":");
   
       const handler = flatExpressions[type];
   
       if (!handler) return null;
   
       return handler(params, index); // return จริง ไม่แปลง string
     }
   
     return template.replace(/{{(.*?)}}/g, (_, expr) => {
       const [type, params] = expr.split(":");
   
       const handler = flatExpressions[type];
   
       if (!handler) return "";
   
       return handler(params, index);
     });
   }
    */
    const generateData = () => {
        const result = [];

        for (let i = 0; i < rows; i++) {
            const obj = {};

            columns.forEach((col) => {
                if (!col.name) return;

                // ถ้ามี template ให้ใช้ template engine
                if (col.template) {
                    obj[col.name] = parseTemplate(col.template, i);
                    return;
                }

                // faker function
                if (col.type?.includes(".")) {
                    const [group, method] = col.type.split(".");
                    obj[col.name] = faker[group][method]();
                    return;
                }

                obj[col.name] = "";
            });

            result.push(obj);
        }

        setData(result);
    };

    const columnMap = columns.map((item) => ({
        title: item.name,
        dataIndex: item.name,
        key: item.name

    }))

    const tableColumns = columns
        .filter((c) => c.name)
        .map((c) => ({
            title: c.name,
            dataIndex: c.name,
            key: c.name
        }));

    return (
        <div className="grid grid-cols-12 items-start justify-center w-full h-fit p-10 gap-2 ">
            <Card className="col-span-12 ">
                <Title level={3}>DBML</Title>
                <div className="flex items-start justify-center flex-col gap-2">
                    <Input.TextArea
                        placeholder="Paste DB schema..."
                        rows={6}
                        value={schemaText}
                        onKeyUp={generateColumnsFromSchema}
                        onChange={(e) => setSchemaText(e.target.value)}
                    />
                    <Button onClick={generateColumnsFromSchema}>
                        Generate Columns From Schema
                    </Button>
                </div>
            </Card>
            <Card className="w-full col-span-12 overflow-auto">
                <Title level={3}>Mock Data Generator</Title>
                <div className="flex items-center justify-end py-3">
                    <ExportGroup data={columnMap} />
                </div>
                <Card title="Columns" style={{ marginBottom: 20, }} >


                    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <SortableContext
                            items={columns.map((c) => c.id)}
                            strategy={verticalListSortingStrategy}

                        >
                            {columns.map((col) => (
                                <SortableRow
                                    key={col.id}
                                    col={col}
                                    removeColumn={removeColumn}
                                    updateColumn={updateColumn}
                                />
                            ))}
                        </SortableContext>
                    </DndContext>
                    <Button onClick={addColumn}>Add Column</Button>
                </Card>
                <Flex justify="space-between" align="start">
                    <Space style={{ marginBottom: 20 }} align="" >
                        Rows
                        <Form
                            className="flex items-center justify-center gap-2"
                            onFinish={generateData}
                        >
                            <Form.Item name="rows" initialValue={rows} style={{ marginBottom: 0 }}>
                                <InputNumber
                                    min={1}
                                    value={rows}
                                    onChange={(v) => setRows(v)}
                                />

                            </Form.Item>
                            <Form.Item style={{ marginBottom: 0 }}>
                                <Button type="primary" htmlType="submit">
                                    Generate Data
                                </Button>
                            </Form.Item>
                        </Form>
                    </Space>
                    <ExportGroup data={data} />
                </Flex>
                <Table
                    columns={tableColumns}
                    dataSource={data}
                    rowKey={(row, i) => i}
                    pagination={false}
                />
            </Card>

            <Card className="col-span-12"  >
                <ChartBar chartData={data} />
            </Card>
        </div>
    );
}

//07-{{number:01,23}}-{{number:100000,999999}}
function parseTemplate(template, index, depth = 0) {
    if (depth > 5) return template; 

    const result = template.replace(/{{(.*?)}}/g, (_, expr) => {
        const [type, params] = expr.split(":");
        const handler = flatExpressions[type];

        if (!handler) return "";

        return handler(params, index);
    });

    if (typeof result === "string" && result.includes("{{")) {
        return parseTemplate(result, index, depth + 1);
    }

    return result;
}

function SortableRow({ col, removeColumn, updateColumn }) {
    const { attributes, listeners, setNodeRef, transform, transition } =
        useSortable({ id: col.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        display: "flex",
        gap: 8,
        marginBottom: 10,
    };



    const previewValue = col.template
        ? parseTemplate(col.template, 0)
        : "";

    return (
        <div ref={setNodeRef} style={style}>

            <Button {...attributes} {...listeners} type="text">
                ☰
            </Button>

            <Input
                style={{ width: '20%' }}
                placeholder="Column name"
                value={col.name}
                onChange={(e) =>
                    updateColumn(col.id, "name", e.target.value)
                }
            />


            <Select
                style={{ width: 220 }}
                value={col.type}
                options={fakerOptions}
                showSearch
                placeholder="Select type"
                onChange={(v) => {

                    const found = allOptions.find(o => o.value === v);

                    if (found?.template) {
                        updateColumn(col.id, "type", v);
                        updateColumn(col.id, "template", found.template);
                        !col.name && updateColumn(col.id, "name", found.label)

                    } else {
                        updateColumn(col.id, "type", v);
                        updateColumn(col.id, "template", "");
                        !col.name && updateColumn(col.id, "name", found.label)
                    }
                }}
            />


            <div className="flex items-center justify-center relative w-full">
                <Input
                    placeholder="Template"
                    value={col.template}
                    onChange={(e) =>
                        updateColumn(col.id, "template", e.target.value)
                    }
                    style={{ width: '100%' }}
                />

                <span className="absolute -bottom-7 left-3 text-green-400!" style={{ fontFamily: "monospace" }}>
                    {previewValue}
                </span>
            </div>

            <Button type="link" danger onClick={() => removeColumn(col.id)}>
                X
            </Button>

        </div>
    );
}


export const ExportGroup = ({ data }) => {
    const tableRef = useRef(null);

    const exportImage = async () => {
        if (!tableRef.current) return;

        const dataUrl = await toPng(tableRef.current);

        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = "mockdata.png";
        a.click();
    };

    const exportExcel = () => {
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(wb, ws, "mockdata");
        XLSX.writeFile(wb, "mockdata.xlsx");
    };

    const exportCSV = () => {
        const ws = XLSX.utils.json_to_sheet(data);
        const csv = XLSX.utils.sheet_to_csv(ws);

        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = "mockdata.csv";
        a.click();
    };

    const exportJSON = () => {
        const blob = new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json"
        });

        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = "mockdata.json";
        a.click();
    };

    const exportPGInsert = () => {
        if (!data?.length) return;

        const tableName = "mock_table"; // เปลี่ยนเป็นชื่อตารางที่ต้องการ
        const columns = Object.keys(data[0]);

        const values = data
            .map((row) => {
                const rowValues = columns.map((col) => {
                    const val = row[col];

                    if (val === null || val === undefined) return "NULL";

                    if (typeof val === "number" || typeof val === "boolean") {
                        return val;
                    }

                    return `'${String(val).replace(/'/g, "''")}'`; // escape '
                });

                return `(${rowValues.join(", ")})`;
            })
            .join(",\n");

        const sql = `INSERT INTO ${tableName} (${columns.join(", ")})\nVALUES\n${values};`;

        const blob = new Blob([sql], { type: "text/sql" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = "mockdata.sql";
        a.click();

        URL.revokeObjectURL(url);
    };

    return (
        <>
            <Space>
                <Button onClick={exportExcel}>Export Excel</Button>
                <Button onClick={exportCSV}>Export CSV</Button>
                <Button onClick={exportJSON}>Export JSON</Button>
                <Button onClick={exportImage}>Export Image</Button>
                <Button onClick={exportPGInsert}>Export PG </Button>
            </Space>
        </>
    );
};