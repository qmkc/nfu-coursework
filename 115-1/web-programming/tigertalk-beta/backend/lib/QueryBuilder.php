<?php

final class QueryBuilder
{
    private PDO $pdo;
    private string $table;
    private array $wheres = [];
    private array $bindings = [];
    private ?string $orderCol = null;
    private string $orderDir = 'ASC';
    private ?int $limitN = null;

    public function __construct(PDO $pdo, string $table)
    {
        $this->pdo = $pdo;
        $this->table = $table;
    }

    public function where(string $column, string $operator, mixed $value): self
    {
        $placeholder = ':w' . count($this->bindings);
        $this->wheres[] = "$column $operator $placeholder";
        $this->bindings[$placeholder] = $value;
        return $this;
    }

    public function orderBy(string $column, string $direction = 'ASC'): self
    {
        $this->orderCol = $column;
        $this->orderDir = strtoupper($direction) === 'DESC' ? 'DESC' : 'ASC';
        return $this;
    }

    public function limit(int $n): self
    {
        $this->limitN = $n;
        return $this;
    }

    public function get(): array
    {
        $sql = "SELECT * FROM {$this->table}" . $this->whereSql();
        if ($this->orderCol !== null) {
            $sql .= " ORDER BY {$this->orderCol} {$this->orderDir}";
        }
        if ($this->limitN !== null) {
            $sql .= " LIMIT {$this->limitN}";
        }

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($this->bindings);
        return $stmt->fetchAll();
    }

    public function first(): ?array
    {
        $this->limitN = 1;
        $rows = $this->get();
        return $rows[0] ?? null;
    }

    public function insert(array $data): string
    {
        // 主鍵是 UUID 不是自增欄位，沒有 lastInsertId() 可用，id 要在這裡自己產生。
        if (!array_key_exists('id', $data)) {
            $data = ['id' => uuid7(), ...$data];
        }

        $columns = array_keys($data);
        $bound = [];
        $placeholders = [];
        foreach ($columns as $column) {
            $placeholders[] = ":i_$column";
            $bound[":i_$column"] = $data[$column];
        }

        $sql = "INSERT INTO {$this->table} (" . implode(', ', $columns) . ') VALUES (' . implode(', ', $placeholders) . ')';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($bound);
        return (string) $data['id'];
    }

    public function update(array $data): int
    {
        if ($this->wheres === []) {
            throw new RuntimeException('update() requires at least one where() clause');
        }

        $sets = [];
        $bound = [];
        foreach ($data as $column => $value) {
            $sets[] = "$column = :u_$column";
            $bound[":u_$column"] = $value;
        }

        $sql = "UPDATE {$this->table} SET " . implode(', ', $sets) . $this->whereSql();
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([...$bound, ...$this->bindings]);
        return $stmt->rowCount();
    }

    public function delete(): int
    {
        if ($this->wheres === []) {
            throw new RuntimeException('delete() requires at least one where() clause');
        }

        $sql = "DELETE FROM {$this->table}" . $this->whereSql();
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($this->bindings);
        return $stmt->rowCount();
    }

    private function whereSql(): string
    {
        return $this->wheres === [] ? '' : ' WHERE ' . implode(' AND ', $this->wheres);
    }
}

final class Db
{
    public static function table(string $name): QueryBuilder
    {
        return new QueryBuilder(Database::pdo(), $name);
    }
}
